import { groupOptions } from './group-options';

describe('groupOptions', () => {
  it('is empty while the groups are loading', () => {
    expect(groupOptions(undefined)).toEqual([]);
  });

  it('means general departures with one group or none', () => {
    const general = [{ name: 'Salidas generales', link: 'grupo/0', number: 0 }];

    expect(groupOptions([])).toEqual(general);
    expect(groupOptions([{ id: 'Grupo 1', publishers: [] }])).toEqual(general);
  });

  it('lists several groups by number, also past 9', () => {
    const options = groupOptions([
      { id: 'Grupo 10', publishers: [] },
      { id: 'Grupo 2', publishers: [] },
      { id: 'Grupo 1', publishers: [] },
    ]);

    expect(options.map((o) => o.number)).toEqual([1, 2, 10]);
    expect(options[2]).toEqual({ name: 'Grupo 10', link: 'grupo/10', number: 10 });
  });
});
