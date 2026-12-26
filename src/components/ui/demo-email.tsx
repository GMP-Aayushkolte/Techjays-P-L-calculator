export interface DemoEmailData {
  from: string;
  to: string;
  subject: string;
  text: string;
  url: string;
}

/** Shown on test sites without email settings: the email that would have gone out. */
export function DemoEmail({ from, to, subject, text, url }: DemoEmailData) {
  const [before, after] = text.split(url);
  return (
    <div
      role="status"
      className="rounded-lg border border-dashed border-[#4048C8]/60 bg-white p-4 text-sm text-[#191A42]"
    >
      <p className="font-semibold text-[#4048C8]">Demo: this email was not sent</p>
      <dl className="mt-2 space-y-0.5 break-words">
        {[
          ["From", from],
          ["To", to],
          ["Subject", subject],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="inline text-[#191A42]/60">{k}: </dt>
            <dd className="inline font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 whitespace-pre-line break-words border-t border-[#191A42]/10 pt-3">
        {before}
        <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-[#4048C8] underline">
          Open the link
        </a>
        {after}
      </p>
    </div>
  );
}
