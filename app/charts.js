/* Hearth — charts.
 * Small hand-drawn canvas charts (donut + grouped bars). No chart library,
 * no network. All text that matters also appears as HTML next to the canvas,
 * so the page is readable even if the canvas is ignored.
 */
'use strict';

(function () {
  /* Sizes the canvas to its container (up to maxW x maxH, keeping the
   * aspect ratio) so charts never overflow a narrow phone screen, then
   * scales for the device pixel ratio. Returns the context and the CSS
   * pixel size the drawing code should lay out against. */
  function setupCanvas(canvas, maxW, maxH) {
    var dpr = window.devicePixelRatio || 1;
    var cssW = Math.min(maxW, canvas.clientWidth || maxW);
    var cssH = Math.round(maxH * cssW / maxW);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, W: cssW, H: cssH };
  }

  /* slices: [{label, value, color}]. Draws a donut with a hole and a total
   * in the middle. Slices with value 0 are skipped. */
  function drawDonut(canvas, slices, centerLabel) {
    var s = setupCanvas(canvas, 220, 220);
    var ctx = s.ctx, W = s.W, H = s.H;
    var total = slices.reduce(function (sum, s) { return sum + s.value; }, 0);
    var cx = W / 2, cy = H / 2, rOuter = 100, rInner = 62;
    ctx.clearRect(0, 0, W, H);
    if (total <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
      ctx.fillStyle = '#e5e0d5';
      ctx.fill();
    } else {
      var start = -Math.PI / 2;
      slices.forEach(function (s) {
        if (s.value <= 0) return;
        var angle = (s.value / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rOuter, start, start + angle);
        ctx.closePath();
        ctx.fillStyle = s.color;
        ctx.fill();
        start += angle;
      });
    }
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(centerLabel, cx, cy - 10);
    ctx.fillStyle = '#6b7280';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('spent this month', cx, cy + 11);
  }

  /* groups: [{label, income, expenses}]. Draws two bars per month
   * (green income, red expenses) with value labels on top. */
  function drawMonthBars(canvas, groups) {
    var s = setupCanvas(canvas, 640, 300);
    var ctx = s.ctx, W = s.W, H = s.H;
    ctx.clearRect(0, 0, W, H);
    var padL = 58, padR = 14, padT = 30, padB = 34;
    var maxVal = 0;
    groups.forEach(function (g) {
      maxVal = Math.max(maxVal, g.income, g.expenses);
    });
    if (maxVal <= 0) maxVal = 1;
    maxVal = Math.ceil(maxVal / 1000) * 1000;
    var plotW = W - padL - padR, plotH = H - padT - padB;

    /* gridlines + y labels */
    ctx.strokeStyle = '#e5e0d5';
    ctx.fillStyle = '#6b7280';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var i = 0; i <= 4; i++) {
      var y = padT + (plotH * i) / 4;
      var val = maxVal * (1 - i / 4);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText('$' + Math.round(val).toLocaleString('en-US'), padL - 8, y);
    }

    var groupW = plotW / groups.length;
    var barW = Math.min(46, groupW / 3.2);
    groups.forEach(function (g, gi) {
      var gx = padL + groupW * gi + groupW / 2;
      var bars = [
        { value: g.income, color: '#14532d' },
        { value: g.expenses, color: '#dc2626' }
      ];
      bars.forEach(function (b, bi) {
        var h = (b.value / maxVal) * plotH;
        var x = gx - barW - 3 + bi * (barW + 6);
        var y = padT + plotH - h;
        ctx.fillStyle = b.color;
        ctx.fillRect(x, y, barW, h);
        ctx.fillStyle = '#1f2937';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('$' + Math.round(b.value).toLocaleString('en-US'), x + barW / 2, y - 4);
      });
      ctx.fillStyle = '#1f2937';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(g.label, gx, padT + plotH + 8);
    });

    /* legend */
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#14532d';
    ctx.fillRect(padL, 8, 12, 12);
    ctx.fillStyle = '#1f2937';
    ctx.fillText('Income', padL + 18, 14);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(padL + 92, 8, 12, 12);
    ctx.fillStyle = '#1f2937';
    ctx.fillText('Expenses', padL + 110, 14);
  }

  /* pace: {days, planned, actual: [{day, cum}], lastDay}. Draws cumulative
   * spending as a solid line against the ideal linear pace (dashed): the
   * month's planned spending spread evenly over its days. The actual line
   * stops at lastDay, the last day with spending; the ideal line runs the
   * full month. */
  function drawPaceChart(canvas, pace) {
    var s = setupCanvas(canvas, 640, 300);
    var ctx = s.ctx, W = s.W, H = s.H;
    ctx.clearRect(0, 0, W, H);
    var padL = 58, padR = 24, padT = 34, padB = 34;
    var lastCum = pace.actual.length ? pace.actual[pace.actual.length - 1].cum : 0;
    var maxVal = Math.max(pace.planned, lastCum) * 1.08;
    if (maxVal <= 0) maxVal = 1;
    maxVal = Math.ceil(maxVal / 1000) * 1000;
    var plotW = W - padL - padR, plotH = H - padT - padB;

    /* gridlines + y labels */
    ctx.strokeStyle = '#e5e0d5';
    ctx.fillStyle = '#6b7280';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var i = 0; i <= 4; i++) {
      var y = padT + (plotH * i) / 4;
      var val = maxVal * (1 - i / 4);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText('$' + Math.round(val).toLocaleString('en-US'), padL - 8, y);
    }

    function xFor(day) { return padL + (plotW * (day - 1)) / Math.max(1, pace.days - 1); }
    function yFor(v) { return padT + plotH - (v / maxVal) * plotH; }

    /* x labels: 1st, 5th, 10th, 15th, 20th, 25th, last day */
    ctx.fillStyle = '#1f2937';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    var xDays = [1, 5, 10, 15, 20, 25, pace.days];
    xDays.forEach(function (d) {
      ctx.fillText(String(d), xFor(d), padT + plotH + 8);
    });

    /* ideal pace: dashed grey line, full month */
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(xFor(1), yFor(pace.planned / pace.days));
    ctx.lineTo(xFor(pace.days), yFor(pace.planned));
    ctx.stroke();
    ctx.setLineDash([]);

    /* actual cumulative spending, solid line up to lastDay, with dots */
    var idealAtLast = pace.planned * pace.lastDay / pace.days;
    var actualAtLast = pace.lastDay > 0 ? pace.actual[pace.lastDay - 1].cum : 0;
    var ahead = actualAtLast > idealAtLast;
    ctx.strokeStyle = ahead ? '#b91c1c' : '#14532d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (var d = 1; d <= pace.lastDay; d++) {
      var px = xFor(d), py = yFor(pace.actual[d - 1].cum);
      if (d === 1) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = ahead ? '#b91c1c' : '#14532d';
    for (var d2 = 1; d2 <= pace.lastDay; d2++) {
      if (d2 === 1 || d2 % 5 === 0 || d2 === pace.lastDay) {
        ctx.beginPath();
        ctx.arc(xFor(d2), yFor(pace.actual[d2 - 1].cum), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    /* end labels: kept apart on purpose — the two lines end close together,
     * so Actual sits above its last point (right-aligned to it) and Ideal
     * sits below its line end (right-aligned to the plot edge). */
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = ahead ? '#b91c1c' : '#14532d';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Actual $' + Math.round(actualAtLast).toLocaleString('en-US'),
      xFor(pace.lastDay) - 8, yFor(actualAtLast) - 6);
    ctx.fillStyle = '#6b7280';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    /* at the line's start, above the dashed line: the right end is crowded
     * by the actual line, but the bottom-left corner is empty. */
    ctx.fillText('Ideal $' + Math.round(pace.planned).toLocaleString('en-US'),
      padL + 4, yFor(pace.planned / pace.days) - 6);

    /* legend */
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '13px system-ui, sans-serif';
    ctx.strokeStyle = ahead ? '#b91c1c' : '#14532d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(padL, 14);
    ctx.lineTo(padL + 22, 14);
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.fillText('Actual spending', padL + 28, 14);
    ctx.strokeStyle = '#9ca3af';
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(padL + 158, 14);
    ctx.lineTo(padL + 180, 14);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillText('Ideal pace', padL + 186, 14);
  }

  window.HearthCharts = {
    drawDonut: drawDonut,
    drawMonthBars: drawMonthBars,
    drawPaceChart: drawPaceChart
  };
})();
