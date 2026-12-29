import type { FC } from 'react';
import { ExternalLink, Scale } from 'lucide-react';
import type { OfficialReference } from '../../config/simulatorConfig';

/** Només permet enllaços http(s) vàlids: bloqueja `javascript:`, `data:` i similars. */
function safeExternalUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

interface ReferenceListProps {
  references: readonly OfficialReference[];
  title?: string;
}

/** Bloc reutilitzable de fonts i referències oficials (enllaços en pestanya nova). */
export const ReferenceList: FC<ReferenceListProps> = ({
  references,
  title = 'Fonts oficials de referència',
}) => {
  if (references.length === 0) return null;

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
        <Scale size={13} aria-hidden="true" />
        {title}
      </h2>
      <ul className="mt-2 space-y-2">
        {references.map((ref) => {
          const safeUrl = safeExternalUrl(ref.url);
          return (
          <li key={ref.id} className="text-xs leading-relaxed text-slate-600">
            {safeUrl ? (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
              >
                {ref.title}
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            ) : (
              <span className="font-semibold text-slate-700">{ref.title}</span>
            )}
            <span className="text-slate-600">
              {' '}
              · {ref.publisher} {ref.year}
            </span>
            {ref.note && <p className="text-slate-600">{ref.note}</p>}
          </li>
          );
        })}
      </ul>
    </section>
  );
};

export default ReferenceList;
