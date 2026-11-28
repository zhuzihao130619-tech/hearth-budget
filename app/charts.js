/* Hearth — charts.
 * Small hand-drawn canvas charts (donut + grouped bars). No chart library,
 * no network. All text that matters also appears as HTML next to the canvas,
 * so the page is readable even if the canvas is ignored.
 */
'use strict';

(function () {
  function setupCanvas(canvas, cssWidth, cssHeight) {
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    canvas.style.width = cssWidth + 'px';
    canvas.style.height = cssHeight + 'px';
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* slices: [{label, value, color}]. Draws a donut with a hole and a total
   * in the middle. Slices with value 0 are skipped. */
  function drawDonut(canvas, slices, centerLabel) {
    var W = 220, H = 220;
    var ctx = setupCanvas(canvas, W, H);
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
    var W = 640, H = 300;
    var ctx = setupCanvas(canvas, W, H);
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

  window.HearthCharts = {
    drawDonut: drawDonut,
    drawMonthBars: drawMonthBars
  };
})();
