import { DisclaimerType } from '@c_types/means-graph.type';
import { GraphSelectionType } from '@enums/chart-typology.enum';
import { ChartConfiguration, ChartData, ChartType } from 'chart.js';

export interface GraphView {
  type: ChartType;
  data: ChartData;
  options?: ChartConfiguration['options'];
  heightPx?: number;
  /**
   * A second line under each category label of a horizontal bar chart, by data index,
   * drawn in HTML so it can be a focusable link. The chart must leave that line empty.
   */
  subLabels?: (SubLabel | null)[];
}

export interface SubLabel {
  text: string;
  /** Router link; null shows plain text. */
  route: string[] | null;
  ariaLabel?: string;
}

export interface GraphSelectionBtn {
  value: GraphSelectionType;
  active: boolean;
  description: string;
  label: string;
  icon: string;
}

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface DisclaimerInfo {
  title: string;
  description: string;
  type: DisclaimerType;
  icon: string;
  isAccordion: boolean;
  isOpen: boolean;
}
