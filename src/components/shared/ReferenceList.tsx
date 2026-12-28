import type { FC } from 'react';
import { ExternalLink, Scale } from 'lucide-react';
import type { OfficialReference } from '../../config/simulatorConfig';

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
      <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
        <Scale size={13} aria-hidden="true" />
        {title}
      </h2>
      <ul className="mt-2 space-y-2">
        {references.map((ref) => (
          <li key={ref.id} className="text-xs leading-relaxed text-slate-600">
            <a
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
            >
              {ref.title}
              <ExternalLink size={11} aria-hidden="true" />
            </a>
            <span className="text-slate-400">
              {' '}
              · {ref.publisher} {ref.year}
            </span>
            {ref.note && <p className="text-slate-500">{ref.note}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default ReferenceList;
