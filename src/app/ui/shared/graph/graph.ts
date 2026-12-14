import { ChangeDetectionStrategy, Component, computed, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OpisGroup, OpisGroupType } from '@enums/opis-group.enum';
import { GraphView } from '@interfaces/graph-config.interface';
import { BoxAndWiskers, BoxPlotController } from '@sgratzl/chartjs-chart-boxplot';
import { CartesianScaleOptions, Chart, ChartConfiguration, ChartData, Plugin } from 'chart.js';
import { toFont } from 'chart.js/helpers';
import annotationPlugin from 'chartjs-plugin-annotation';
import { BaseChartDirective } from 'ng2-charts';

Chart.register(annotationPlugin, BoxPlotController, BoxAndWiskers);
const boxDefaults = (Chart.defaults.elements as unknown as Record<string, Record<string, unknown>>)['boxandwhiskers'];
boxDefaults['meanRadius'] = 0;
boxDefaults['outlierRadius'] = 0;

/** Where the sub-label of a category goes, in px from the top-left of the graph box. */
export interface SubLabelBox {
  top: number;
  left: number;
  width: number;
}

@Component({
  selector: 'opis-graph',
  imports: [BaseChartDirective, RouterLink],
  templateUrl: `./grap.html`,
  styleUrl: './graph.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Graph implements OnInit {
  private readonly _baseOptions = this.setInitOptions();
  protected readonly chartOptions = computed<ChartConfiguration['options']>(() => {
    const override = this.dataChart()?.options;
    if (!override) return this._baseOptions;

    return {
      ...this._baseOptions,
      ...override,
      scales: { ...this._baseOptions?.scales, ...override.scales },
      plugins: { ...this._baseOptions?.plugins, ...override.plugins },
    };
  });

  readonly dataChart = input.required<GraphView>();
  protected coloredDataChart: ChartData;

  protected readonly subLabelBoxes = signal<SubLabelBox[]>([]);
  protected readonly chartPlugins: Plugin[] = [
    { id: 'opisSubLabels', afterLayout: (chart) => this.placeSubLabels(chart) },
  ];

  ngOnInit(): void {
    this.addBrandColorToDataset();
  }

  private isOpisGroup(value: unknown): value is OpisGroupType {
    return Object.values(OpisGroup).includes(value as OpisGroupType);
  }

  private cssVar(name: string): string {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  private hexToRgba(hex: string, alpha: number): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  private getColor(labelGroup: OpisGroupType): string {
    const blue = this.cssVar('--blue-900');
    const red = this.cssVar('--red-900');
    const sand = this.cssVar('--sand-500');
    const defaultGrey = this.cssVar('--gray-700');

    const colors = new Map<OpisGroupType, string>([
      [OpisGroup.Group1, blue],
      [OpisGroup.Group2, red],
      [OpisGroup.Group3, sand],
    ]);

    return colors.get(labelGroup) ?? defaultGrey;
  }

  private addBrandColorToDataset(): void {
    const datasets = this.dataChart().data.datasets;

    this.dataChart().data.datasets = datasets.map((set) => {
      const label = set.label;

      if (!this.isOpisGroup(label)) {
        return set;
      }

      const color = this.getColor(label);

      return {
        ...set,
        borderColor: color,
        backgroundColor: this.hexToRgba(color, 0.6),
      };
    });
  }

  /**
   * Lines each sub-label up with the empty second line of its category tick. Runs on every
   * layout (data change, resize), so the HTML follows the canvas.
   */
  private placeSubLabels(chart: Chart): void {
    const scale = chart.scales['y'];
    if (!this.dataChart().subLabels || !scale || scale.axis !== 'y') {
      if (this.subLabelBoxes().length) this.subLabelBoxes.set([]);
      return;
    }

    const { ticks, grid } = scale.options as CartesianScaleOptions;
    const lineHeight = toFont(ticks.font as Parameters<typeof toFont>[0]).lineHeight;
    const tickLength = grid.display && grid.drawTicks ? (grid.tickLength ?? 0) : 0;
    const textRight = scale.right - tickLength - ticks.padding;
    const { offsetLeft, offsetTop } = chart.canvas;

    this.subLabelBoxes.set(
      scale.ticks.map((_, i) => ({
        top: offsetTop + scale.getPixelForTick(i) + lineHeight / 2,
        left: offsetLeft + scale.left,
        width: Math.max(0, textRight - scale.left),
      })),
    );
  }

  private setInitOptions(): ChartConfiguration['options'] {
    return {
      // We use these empty structures as placeholders for dynamic theming.
      scales: {
        x: {},
        y: {
          beginAtZero: true,
        },
      },
      plugins: {
        legend: {
          display: true,
        },
      },
    };
  }
}
