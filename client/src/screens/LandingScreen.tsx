import { Heart, MapPin, MessageCircle } from 'lucide-react';
import { ButtonLink } from '../ui/Button.tsx';

const POINTS = [
  { icon: MapPin, title: 'Close by first', text: 'Suggestions start with people near you who share your Interest Tags.' },
  { icon: Heart, title: 'Crush, then connect', text: 'Send a Crush. When it is mutual, you are connected.' },
  { icon: MessageCircle, title: 'Then talk', text: 'Connected people chat in real time. Nobody else can message you.' },
];

export function LandingScreen() {
  return (
    <div className="flex flex-col gap-xl">
      <section aria-labelledby="landing-title" className="flex flex-col items-start gap-md py-lg md:py-2xl">
        <h1 id="landing-title" className="max-w-prose text-display">
          Meet people who like what you like.
        </h1>
        <p className="max-w-prose text-lead text-text-muted">
          Matcha suggests profiles near you, ranked by Common Tags and popularity. Free, simple, and nobody messages you
          without a mutual Crush.
        </p>
        <div className="flex flex-wrap gap-xs">
          <ButtonLink to="/register">Sign up</ButtonLink>
          <ButtonLink to="/login" variant="secondary">
            Log in
          </ButtonLink>
        </div>
      </section>
      <ul className="grid gap-sm md:grid-cols-3">
        {POINTS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex flex-col gap-2xs rounded-card bg-surface p-md shadow-card">
            <Icon aria-hidden="true" className="size-icon-lg text-primary" />
            <h2 className="text-subheading">{title}</h2>
            <p className="text-text-muted">{text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
