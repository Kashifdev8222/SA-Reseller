import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiFetch } from '../lib/api';

type Notice = {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

function when(value: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function NoticesPage() {
  const queryClient = useQueryClient();
  const notices = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<{ data: Notice[] }>('/notifications'),
  });
  const markRead = useMutation({
    mutationFn: (id: string) => apiFetch(`/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Account</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Notices</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-ink/75">
        These are the notices for this sign-in only. Email and text messages are not sent.
      </p>
      {notices.isError ? (
        <p className="mt-4 text-sm text-clay">{notices.error instanceof ApiError ? notices.error.message : 'Notices could not be loaded.'}</p>
      ) : null}
      <div className="mt-8 space-y-3">
        {(notices.data?.data ?? []).map((notice) => (
          <article key={notice.id} className="rounded-2xl border border-line bg-white px-4 py-3">
            <p className="text-xl">{notice.title}</p>
            <p className="mt-1 text-sm text-ink/75">{notice.body}</p>
            <p className="mt-2 text-sm text-ink/55">{when(notice.createdAt)}</p>
            {notice.readAt ? (
              <p className="mt-2 text-sm text-ok">Read</p>
            ) : (
              <button className="btn mt-3 px-4 py-2 text-sm" type="button" onClick={() => markRead.mutate(notice.id)}>
                Mark read
              </button>
            )}
          </article>
        ))}
        {notices.data?.data.length === 0 ? <p className="text-ink/70">No notices yet.</p> : null}
      </div>
    </section>
  );
}
