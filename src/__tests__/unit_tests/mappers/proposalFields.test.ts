import { changesOf, nameOf, outdatedFieldsOf } from '../../../features/proposals/proposalView';
import { mapRefugeProposalFromDTO } from '../../../services/mappers/RefugeProposalMapper';

const t = ((key: string) => key) as any;
const dto = (payload: unknown, refuge_snapshot: unknown = null) => ({ id: 'p1', refuge_id: 'r', refuge_snapshot, action: 'update', payload, comment: null, status: 'pending', creator_uid: 'pau', created_at: '2026-12-20', reviewer_uid: null, reviewed_at: null }) as any;

describe('Dades d\'una proposta', () => {
  it('conserva el que està bé, també el que s\'esborra', () => {
    const payload = { name: 'Aula', surname: null, altitude: 1800, coord: { lat: 42, long: 0.3 }, links: ['https://a.example'], info_comp: { eau: 1, bois: false } };
    const proposal = mapRefugeProposalFromDTO(dto(payload));
    expect(proposal.payload).toEqual(payload);
    expect(proposal.unreadable_fields).toBeUndefined();
  });
  it('aparta el que no és del tipus que toca o no es coneix, i ho apunta', () => {
    const proposal = mapRefugeProposalFromDTO(dto({ name: { a: 1 }, altitude: '1800', coord: { lat: 900, long: 0 }, links: 'x', owner: 'jo', type: 'fermé', info_comp: { eau: 'sí', bois: 1, rar: 1 } }));
    expect(proposal.payload).toEqual({ type: 'fermé', info_comp: { bois: 1 } });
    expect(proposal.unreadable_fields).toEqual(['name', 'altitude', 'coord', 'links', 'owner', 'eau', 'rar']);
  });
  it.each([['text'], [[1]], [7], [null]])('un contingut com %j no fa petar la revisió', (payload) => {
    const proposal = mapRefugeProposalFromDTO(dto(payload));
    expect(proposal.payload).toBeNull();
    expect(() => { changesOf(proposal, 'ca', t); nameOf(proposal); }).not.toThrow();
  });
  it('el segon nom també es veu a la revisió', () => {
    const proposal = mapRefugeProposalFromDTO(dto({ surname: 'Nou' }, { id: 'r', name: 'Aula', coord: { lat: 42, long: 0.3 } }));
    expect(changesOf(proposal, 'ca', t).map((change) => change.label)).toContain('propose.field.surname');
  });
  it('avisa del que ha canviat des que es va enviar i es tornaria a canviar', () => {
    const before = { id: 'r', name: 'Aula', altitude: 1800, coord: { lat: 42, long: 0.3 }, info_comp: { eau: 0, bois: 0 } };
    const proposal = mapRefugeProposalFromDTO(dto({ name: 'Aula nova', altitude: 1800, info_comp: { eau: 0, bois: 1 } }, before));
    const current = { ...before, altitude: 1850, info_comp: { eau: 1, bois: 0 } } as any;
    expect(outdatedFieldsOf(proposal, current, 'ca', t)).toEqual(['propose.field.altitude']);
    expect(outdatedFieldsOf(proposal, before as any, 'ca', t)).toEqual([]);
  });
  it('no avisa d\'equipaments ni d\'enllaços: el servidor conserva els que ha canviat algú altre', () => {
    const before = { id: 'r', name: 'Aula', coord: { lat: 42, long: 0.3 }, links: ['https://a.example'], info_comp: { eau: 0, bois: 0 } };
    const proposal = mapRefugeProposalFromDTO(dto({ links: ['https://a.example', 'https://b.example'], info_comp: { eau: 0, bois: 1 } }, before));
    const current = { ...before, links: ['https://a.example', 'https://c.example'], info_comp: { eau: 1, bois: 0 } } as any;
    expect(outdatedFieldsOf(proposal, current, 'ca', t)).toEqual([]);
  });
});
