import React from 'react';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, WAIT } from '../../testHelpers/actions';
import { RenovationCard } from '../../../features/renovations/components/RenovationCard';
import { kindImage, kindOf, placeOf } from '../../../features/shared/refugeView';
import { refugeRepository, renovationRepository } from '../../../repositories';
import type { Location, Renovation } from '../../../models';

isolateTests();
const PHOTO = { key: 'k1', url: 'https://media.test/k1.jpg' } as Location['images_metadata'] extends (infer M)[] | null | undefined ? M : never;

async function setUp(images: Location['images_metadata'], uid?: (renovation: Renovation) => string) {
  const [renovation] = await renovationRepository.list();
  const refuges = await refugeRepository.list();
  const refuge = { ...refuges.find(({ id }) => id === renovation.refuge_id)!, images_metadata: images };
  jest.spyOn(refugeRepository, 'list').mockResolvedValue(refuges.map((item) => (item.id === refuge.id ? refuge : item)));
  const onPress = jest.fn();
  await renderScreen(() => <RenovationCard renovation={renovation} uid={uid?.(renovation)} onPress={onPress} />);
  return { renovation, refuge, onPress };
}
const source = async () => (await screen.findByTestId('renovation-cover-image', {}, WAIT)).props.source;

describe('Targeta d\'una reforma', () => {
  it('ensenya la foto del refugi', async () => {
    await setUp([PHOTO]);
    expect([await source()].flat()[0]).toMatchObject({ uri: PHOTO.url, cacheKey: PHOTO.key });
  });

  it('sense cap foto, ensenya el dibuix del tipus de refugi', async () => {
    const { refuge } = await setUp([]);
    expect([await source()].flat()[0]).toEqual(kindImage(kindOf(refuge.type)));
  });

  it('diu on és i quanta gent hi va', async () => {
    const { renovation, refuge } = await setUp([PHOTO]);
    await source();
    expect(screen.getByText(placeOf(refuge))).toBeTruthy();
    expect(screen.getByText(t('reform.people', { count: renovation.participants_uids!.length + 1 }))).toBeTruthy();
  });

  it('mentre no se sap el refugi, ja es llegeix, sense ensenyar cap dibuix que no toca', async () => {
    jest.spyOn(refugeRepository, 'list').mockReturnValue(new Promise(() => {}));
    const [renovation] = await renovationRepository.list();
    await renderScreen(() => <RenovationCard renovation={renovation} onPress={jest.fn()} />);
    expect(await screen.findByText(renovation.description, {}, WAIT)).toBeTruthy();
    expect(screen.queryByTestId('renovation-cover')).toBeNull();
  });

  it('tota la targeta obre la reforma, i el lector en diu el nom i el paper de qui mira', async () => {
    const { renovation, refuge, onPress } = await setUp([PHOTO], ({ creator_uid }) => creator_uid);
    await source();
    const card = screen.getByTestId(`renovation-${renovation.id}`);
    expect(card.props.accessibilityLabel).toContain(refuge.name);
    expect(card.props.accessibilityLabel).toContain(t('reform.organising'));
    expect(within(card).getByText(t('reform.organising'))).toBeTruthy();
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalledWith(renovation.id);
  });
});
