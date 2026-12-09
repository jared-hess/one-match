import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProfileForm } from './ProfileForm';
import { getSupabase } from '../../lib/supabase';
import { upsertOwnProfile } from '../../lib/profiles';

vi.mock('../../lib/supabase', () => ({ getSupabase: vi.fn() }));
vi.mock('../../lib/profiles', () => ({ TERMS_VERSION: '2026-12-08', upsertOwnProfile: vi.fn() }));

it('keeps selected photos and form details after an upload failure, then saves them together on retry', async () => {
  const upload = vi
    .fn()
    .mockResolvedValue({ error: null })
    .mockResolvedValueOnce({ error: null })
    .mockResolvedValueOnce({ error: new Error() });
  const remove = vi.fn().mockResolvedValue({ error: null });
  const from = vi.fn(() => ({ upload, remove }));
  vi.mocked(getSupabase).mockReturnValue({
    available: true,
    client: {
      auth: { getUser: async () => ({ data: { user: { id: 'member' } } }) },
      storage: { from }
    }
  } as unknown as ReturnType<typeof getSupabase>);
  vi.mocked(upsertOwnProfile).mockResolvedValue({ data: null, error: null, demoMode: false });
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
  const done = vi.fn();
  render(<ProfileForm profile={null} onComplete={done} />);
  const pick = screen.getByLabelText('Add photos');
  const choose = (...files: File[]) => fireEvent.change(pick, { target: { files } });
  choose(new File(['pdf'], 'doc.pdf', { type: 'application/pdf' }));
  expect(screen.getByRole('alert')).toHaveTextContent('JPG, PNG, or WebP');
  const photos = ['one', 'two', 'three'].map(
    (name) => new File([name], name + '.jpg', { type: 'image/jpeg' })
  );
  choose(...photos);
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 2' }));
  expect(screen.getAllByRole('img')).toHaveLength(2);
  fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Alex' } });
  fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Oakland' } });
  fireEvent.click(screen.getByRole('checkbox'));
  const save = screen.getByRole('button', { name: 'Save profile' });
  fireEvent.click(save);
  await screen.findByText('Your photos could not be uploaded. Please try again.');
  expect(remove).toHaveBeenCalledWith([upload.mock.calls[0][0]]);
  expect(upsertOwnProfile).not.toHaveBeenCalled();
  fireEvent.click(save);
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
  expect(upload.mock.calls.slice(2).map((call) => call[1])).toEqual([photos[0], photos[2]]);
  expect(from).toHaveBeenCalledWith('member-photos');
  expect(upsertOwnProfile).toHaveBeenCalledWith(
    expect.objectContaining({
      display_name: 'Alex',
      user_id: 'member',
      terms_version: '2026-12-08',
      photo_urls: upload.mock.calls.slice(2).map((call) => call[0])
    })
  );
});
