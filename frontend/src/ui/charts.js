import {
  ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController,
  Filler, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip,
} from 'chart.js';

Chart.register(
  ArcElement, BarController, BarElement, CategoryScale, DoughnutController,
  Filler, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip,
);

const charts = new Map();

export function renderChart(canvas, config) {
  charts.get(canvas.id)?.destroy();
  charts.set(canvas.id, new Chart(canvas, config));
}

export function destroyAllCharts() {
  for (const chart of charts.values()) chart.destroy();
  charts.clear();
}

export const verticalCrosshairPlugin = {
  id: 'verticalCrosshair',
  afterDraw(chart) {
    const tooltip = chart.tooltip;
    if (!tooltip || !tooltip.getActiveElements().length) return;
    const activePoint = tooltip.getActiveElements()[0];
    const ctx = chart.ctx;
    const x = activePoint.element.x;
    const topY = chart.scales.y.top;
    const bottomY = chart.scales.y.bottom;
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.moveTo(x, topY);
    ctx.lineTo(x, bottomY);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(79, 70, 229, 0.35)';
    ctx.stroke();
    ctx.restore();
  }
};
