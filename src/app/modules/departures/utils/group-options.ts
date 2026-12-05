import { Group } from '@core/models/Group';

export interface GroupOption {
  /** "Grupo 1", or "Salidas generales" when the congregation has a single group. */
  name: string;
  /** Route relative to /salidas, e.g. "grupo/2". */
  link: string;
  /** Group number; 0 = general departures. */
  number: number;
}

const GENERAL: GroupOption = { name: 'Salidas generales', link: 'grupo/0', number: 0 };

function groupNumber(group: Group): number {
  return Number.parseInt(group.id.replace('Grupo ', ''), 10) || 0;
}

/**
 * The groups a person can pick in Salidas, in number order.
 * `undefined` while the groups are loading; a single group (or none) means general departures.
 */
export function groupOptions(groups: Group[] | undefined): GroupOption[] {
  if (groups === undefined) return [];
  if (groups.length <= 1) return [GENERAL];
  return [...groups]
    .sort((a, b) => groupNumber(a) - groupNumber(b))
    .map((group) => {
      const number = groupNumber(group);
      return { name: group.id, link: `grupo/${number}`, number };
    });
}
