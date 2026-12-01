import type { ReactNode } from 'react';
import { Link } from 'react-router';
import tokensCss from '../styles/tokens.css?raw';
import { checkPairs, PAIRS, type PairResult } from '../styles/contrast.ts';
import { readTokenSheet, referencedPrimitive, resolve, semanticValue, type Theme } from '../styles/token-sheet.ts';
import { BONUS, COMPONENTS, SCREENS, type ShowcaseEntry } from './registry.ts';

const sheet = readTokenSheet(tokensCss);
const semanticNames = [...sheet.semantic.keys()];
const results = checkPairs(sheet);

function tokensOf(prefix: string): string[] {
  return semanticNames.filter((name) => name.startsWith(prefix) && !name.includes('--', 2));
}

const SECTIONS = [
  { id: 'colours', title: 'Colours' },
  { id: 'contrast', title: 'Contrast' },
  { id: 'typography', title: 'Typography' },
  { id: 'spacing', title: 'Spacing' },
  { id: 'radius', title: 'Radius' },
  { id: 'shadow', title: 'Shadow' },
  { id: 'motion', title: 'Motion' },
  { id: 'components', title: 'Components' },
  { id: 'screens', title: 'Screens' },
  { id: 'bonus', title: 'Bonus' },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-sm">
      <h2 id={id} className="text-heading">
        {title}
      </h2>
      {children}
    </section>
  );
}

function TokenName({ name }: { name: string }) {
  return <code className="text-small font-label break-all">{name}</code>;
}

function ThemeValue({ name, theme }: { name: string; theme: Theme }) {
  const value = semanticValue(sheet, name, theme) ?? '';
  const primitive = referencedPrimitive(value);
  return (
    <span className="text-small text-text-muted break-all">
      {theme}: {primitive ? `${primitive} (${resolve(sheet, name, theme)})` : value}
    </span>
  );
}

function ThemeValues({ name }: { name: string }) {
  return (
    <>
      <ThemeValue name={name} theme="light" />
      <ThemeValue name={name} theme="dark" />
    </>
  );
}

function Colours() {
  return (
    <ul className="grid gap-xs md:grid-cols-2">
      {tokensOf('--color-').map((name) => (
        <li key={name} className="flex items-center gap-xs rounded-card bg-surface p-xs shadow-card">
          <span
            aria-hidden="true"
            className="size-touch shrink-0 rounded-control border border-border"
            style={{ backgroundColor: `var(${name})` }}
          />
          <span className="flex min-w-none flex-col">
            <TokenName name={name} />
            <ThemeValues name={name} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function ratioOf(pair: (typeof PAIRS)[number], theme: Theme): PairResult {
  const result = results.find(
    (candidate) =>
      candidate.theme === theme &&
      candidate.foreground === pair.foreground &&
      candidate.background === pair.background,
  );
  if (!result) throw new Error(`No contrast result for ${pair.foreground} on ${pair.background}`);
  return result;
}

function Ratio({ result }: { result: PairResult }) {
  return (
    <span className="text-small">
      {result.theme}: {result.ratio.toFixed(2)}:1 {result.passes ? 'passes' : 'fails'}
    </span>
  );
}

function PairSample({ foreground, background, minimum }: (typeof PAIRS)[number]) {
  if (minimum >= 4.5) {
    return (
      <span
        className="flex size-touch shrink-0 items-center justify-center rounded-control border border-border font-strong"
        style={{ color: `var(${foreground})`, backgroundColor: `var(${background})` }}
      >
        Aa
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-touch shrink-0 items-center justify-center rounded-control border border-border"
      style={{ backgroundColor: `var(${background})` }}
    >
      <span className="size-md rounded-circle" style={{ backgroundColor: `var(${foreground})` }} />
    </span>
  );
}

function Contrast() {
  const failures = results.filter((result) => !result.passes).length;
  return (
    <>
      <p className="text-text-muted">
        {results.length - failures} of {results.length} pairs meet WCAG AA: 4.5:1 for text, 3:1 for large text and UI
        components. The sample shows the current colour scheme.
      </p>
      <ul className="grid gap-xs md:grid-cols-2">
        {PAIRS.map((pair) => (
          <li
            key={`${pair.foreground} ${pair.background}`}
            className="flex items-center gap-xs rounded-card bg-surface p-xs shadow-card"
          >
            <PairSample {...pair} />
            <span className="flex min-w-none flex-col">
              <TokenName name={pair.foreground} />
              <span className="text-small text-text-muted break-all">
                on {pair.background}, needs {pair.minimum}:1
              </span>
              <Ratio result={ratioOf(pair, 'light')} />
              <Ratio result={ratioOf(pair, 'dark')} />
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

const TYPE_SAMPLE = 'No crushes yet. Go say hi.';

function Typography() {
  return (
    <>
      <ul className="flex flex-col gap-xs">
        {tokensOf('--font-')
          .filter((name) => !name.startsWith('--font-weight-'))
          .map((name) => (
          <li key={name} className="flex flex-col">
            <span className="text-lead" style={{ fontFamily: `var(${name})` }}>
              {TYPE_SAMPLE}
            </span>
            <TokenName name={name} />
            <ThemeValue name={name} theme="light" />
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-sm">
        {tokensOf('--text-').map((name) => (
          <li key={name} className="flex flex-col">
            <span
              className={name === '--text-display' || name === '--text-title' ? 'font-heading font-strong' : ''}
              style={{ fontSize: `var(${name})`, lineHeight: `var(${name}--line-height)` }}
            >
              {TYPE_SAMPLE}
            </span>
            <TokenName name={name} />
            <ThemeValue name={name} theme="light" />
          </li>
        ))}
      </ul>
    </>
  );
}

function Scale({ prefix, sample }: { prefix: string; sample: (name: string) => ReactNode }) {
  return (
    <ul className="grid gap-xs md:grid-cols-2">
      {tokensOf(prefix).map((name) => (
        <li key={name} className="flex items-center gap-sm rounded-card bg-surface p-xs shadow-card">
          {sample(name)}
          <span className="flex min-w-none flex-col">
            <TokenName name={name} />
            <ThemeValues name={name} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Motion() {
  return (
    <ul className="flex flex-col gap-xs">
      {[...tokensOf('--duration-'), ...tokensOf('--ease-')].map((name) => (
        <li key={name} className="flex flex-col">
          <TokenName name={name} />
          <ThemeValue name={name} theme="light" />
          {sheet.reducedMotion.has(name) && (
            <span className="text-small text-text-muted">reduced motion: {sheet.reducedMotion.get(name)}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Entries({ entries, path }: { entries: ShowcaseEntry[]; path: string }) {
  if (entries.length === 0) return <p className="text-text-muted">Nothing here yet.</p>;
  const groups = [...new Set(entries.map((entry) => entry.group))];
  return (
    <div className="grid gap-md md:grid-cols-3">
      {groups.map((group) => (
        <div key={group} className="flex flex-col gap-2xs">
          <h3 className="text-lead">{group}</h3>
          <ul className="flex flex-col gap-3xs">
            {entries
              .filter((entry) => entry.group === group)
              .map((entry) => (
                <li key={entry.slug}>
                  <Link to={`/_design/${path}/${entry.slug}`} className="text-primary underline">
                    {entry.name}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function DesignIndex() {
  return (
    <div className="flex flex-col gap-xl">
      <div className="flex flex-col gap-xs">
        <h1 className="text-title">Design system</h1>
        <nav aria-label="Showcase sections">
          <ul className="flex flex-wrap gap-xs">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="text-primary underline">
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <Section id="colours" title="Colours">
        <Colours />
      </Section>
      <Section id="contrast" title="Contrast">
        <Contrast />
      </Section>
      <Section id="typography" title="Typography">
        <Typography />
      </Section>
      <Section id="spacing" title="Spacing">
        <Scale
          prefix="--spacing-"
          sample={(name) => (
            <span aria-hidden="true" className="h-xs shrink-0 bg-primary" style={{ width: `var(${name})` }} />
          )}
        />
      </Section>
      <Section id="radius" title="Radius">
        <Scale
          prefix="--radius-"
          sample={(name) => (
            <span
              aria-hidden="true"
              className="size-touch shrink-0 border-2 border-primary bg-primary-subtle"
              style={{ borderRadius: `var(${name})` }}
            />
          )}
        />
      </Section>
      <Section id="shadow" title="Shadow">
        <Scale
          prefix="--shadow-"
          sample={(name) => (
            <span
              aria-hidden="true"
              className="size-touch shrink-0 rounded-card bg-surface-raised"
              style={{ boxShadow: `var(${name})` }}
            />
          )}
        />
      </Section>
      <Section id="motion" title="Motion">
        <Motion />
      </Section>
      <Section id="components" title="Components">
        <Entries entries={COMPONENTS} path="components" />
      </Section>
      <Section id="screens" title="Screens">
        <Entries entries={SCREENS} path="screens" />
      </Section>
      <Section id="bonus" title="Bonus">
        <Entries entries={BONUS} path="bonus" />
      </Section>
    </div>
  );
}
