import { buildReportQueue, complaintsOf, versionsOf } from '../../../features/moderation/reportQueue';
import { COMMON_REASONS, MORE_REASONS, TEXT_COMMON_REASONS, TEXT_MORE_REASONS } from '../../../features/moderation/reportReasons';

const media = (id: string, created_at: string, priority = 'normal') => ({ id, created_at, priority, refuge_id: 'r', media_key: id, reason: 'other', status: 'pending', reports_count: 3 });
const text = (id: string, content_id: string, created_at: string, priority = 'normal') => ({ id, content_type: 'doubt' as const, content_id, created_at, priority, text: 'x', current_text: 'x', refuge_id: 'r', refuge_name: null, content_creator_uid: null, reason: 'other', details: null, status: 'pending' });

describe('Llista de denúncies', () => {
  it('primer el més greu, després el més recent, amb fotos i textos barrejats', () => {
    const queue = buildReportQueue([media('m1', '2026-12-20'), media('m2', '2026-12-01', 'high')], [text('t1', 'a', '2026-12-22')]);
    expect(queue.map((item) => item.id)).toEqual(['m2', 't1', 'm1']);
  });
  it('ajunta les denúncies del mateix text i en conserva la gravetat', () => {
    const [item, ...rest] = buildReportQueue([], [text('t1', 'a', '2026-12-20', 'high'), text('t2', 'a', '2026-12-22')]);
    expect(rest).toEqual([]);
    expect(item).toMatchObject({ id: 't2', count: 2, urgent: true });
  });
  it('d\'un mateix text es conserven totes les versions i tots els motius denunciats', () => {
    const greu = { ...text('t1', 'a', '2026-12-20', 'high'), text: 'una amenaça', reason: 'hate', details: 'Llegiu-ho' };
    const [item] = buildReportQueue([], [greu, text('t2', 'a', '2026-12-22'), text('t3', 'a', '2026-12-21')]);
    if (item.kind !== 'text') throw new Error('Havia de ser un text');
    expect(item.reports.map(({ id }) => id)).toEqual(['t2', 't3', 't1']);
    expect(versionsOf(item.reports)).toEqual(['x', 'una amenaça']);
    expect(complaintsOf(item.reports)).toEqual([{ reason: 'other', details: null }, { reason: 'hate', details: 'Llegiu-ho' }]);
  });
  it('un text ofereix els mateixos motius que una foto, menys «hi surto jo»', () => {
    expect([...TEXT_COMMON_REASONS, ...TEXT_MORE_REASONS].sort()).toEqual([...COMMON_REASONS, ...MORE_REASONS].filter((reason) => reason !== 'my_image').sort());
  });
});
