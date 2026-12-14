import { Signal } from '@angular/core';
import { GraphSelectionType } from '@enums/chart-typology.enum';
import { Docente } from '@interfaces/docente.interface';
import { GraphView, SelectOption } from '@interfaces/graph-config.interface';
import { GraphMapper } from '@mappers/graph.mapper';
import { CdsService } from '@services/cds/cds.service';
import { GraphService } from '@services/graph/graph.service';
import { TeachingService } from '@services/teachings/teachings.service';
import { matchesTeachingSearch } from '@utils/strings.utils';
import { AcademicYear } from '../years';

export function GraphResolvers(
  infoCds: CdsService['getInfoCds'],
  infoTeaching: ReturnType<TeachingService['getTeachingGraph']>,
  graphService?: GraphService,
  docentiByVariant?: () => ReadonlyMap<string, Docente>,
): Record<GraphSelectionType, () => GraphView | null> {
  return {
    cds_general: (): GraphView | null => {
      const data = infoCds.value();
      if (!data) return null;
      const courses = graphService
        ? graphService.filterMeansByRange(data.courses)
        : data.courses;
      return GraphMapper.toCdsGeneralGraph(courses);
    },
    teaching_cds: (): GraphView | null => {
      const data = infoTeaching.value();
      if (!data) return null;
      const means = graphService ? graphService.filterMeansByRange(data) : data;
      return GraphMapper.toTeachingGraph(means);
    },
    cds_year: (): GraphView | null => {
      const data = infoCds.value();
      const year = graphService?.selectedYear();
      if (!data || !year) return null;

      const search = graphService!.teachingSearch();
      const vIndex = graphService!.selectedVIndex();

      const yearTeachings = (data.teachingsByYear[year] ?? []).filter(
        (t) => t.schedeopis?.domande != null,
      );
      // Colours are scaled on the whole year, so searching doesn't recolour the bars.
      const schedeDomain = GraphMapper.schedeDomain(yearTeachings);
      const teachings = yearTeachings
        .filter((t) => matchesTeachingSearch(t, search))
        .sort((a, b) => {
          if (a.anno !== b.anno) return a.anno < b.anno ? -1 : 1;
          return a.nome.localeCompare(b.nome);
        });

      if (!teachings.length) return null;

      const schede = teachings.map((t) => t.schedeopis);
      const [, valuesPerV] = graphService!.elaborateFormulaFor(schede);
      const values = valuesPerV[vIndex] ?? [];
      const cdsMean = data.courses[year]?.[0]?.[vIndex] ?? null;

      return GraphMapper.toAcademicYearGraph(
        teachings,
        values,
        cdsMean,
        vIndex,
        schedeDomain,
        docentiByVariant?.() ?? null,
      );
    },
    cds_boxplot: (): GraphView | null => {
      const data = infoCds.value();
      const year = graphService?.selectedYear();
      if (!data || !year) return null;

      const yearTeachings = data.teachingsByYear[year] ?? [];
      const teachings = yearTeachings.filter((t) => t.schedeopis?.domande != null);
      if (!teachings.length) return null;

      const schede = teachings.map((t) => t.schedeopis);
      const [, valuesPerV] = graphService!.elaborateFormulaFor(schede);

      return GraphMapper.toBoxplotGraph(valuesPerV);
    },
  };
}

export function SelectorResolvers(
  infoCds: CdsService['getInfoCds'],
  availableYears: Signal<AcademicYear[]>,
): Record<Exclude<GraphSelectionType, 'cds_general'>, () => SelectOption[]> {
  const yearOptions = (): { value: AcademicYear; label: AcademicYear }[] =>
    availableYears()
      .map((y) => ({ value: y, label: y }))
      .reverse();

  return {
    teaching_cds: () =>
      infoCds.value()?.teachings.map((t) => ({
        value: t.id,
        label: t.canale === 'no' ? t.nome : `${t.nome} (${t.canale})`,
      })) ?? [],
    cds_year: yearOptions,
    cds_boxplot: yearOptions,
  };
}
