import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BottomNav } from '../../components/BottomNav';
import { Icon } from '../../components/Icon';
import './reels.css';

type Reel = {
  id: string;
  title: string;
  text: string;
  /** Short videos are served from our own origin (web/public), so no new vendor sees the visit. */
  video?: { src: string; poster: string };
  image?: string;
  art?: ReactNode;
};

const REELS: Reel[] = [
  {
    id: 'grundere',
    title: 'Møt Madalitso og Hamdi',
    text: 'Gründerne bak Vasko, fra Kristiansand.',
    video: { src: '/grundere.mp4', poster: '/grundere.jpg' },
  },
  {
    id: 'doren',
    title: 'Fra døra til rent og brettet',
    text: 'Slik ser det ut når Vasko-boksen kommer tilbake.',
    image: '/hero.jpg',
  },
  {
    id: 'for-seg',
    title: 'Tøyet ditt vaskes alltid for seg',
    text: 'Vi blander aldri ditt tøy med andres.',
    art: <Icon name="shield" size={120} />,
  },
  {
    id: 'posen',
    title: 'Hva får plass i posen?',
    text: 'Klær, sengetøy og håndklær til hele familien.',
    art: (
      <span className="reel__tile">
        <Icon name="bag" size={110} />
      </span>
    ),
  },
];

export function ReelsScreen() {
  return (
    <main className="reels">
      <div className="reels__feed">
        {REELS.map((reel, index) => (
          <ReelView key={reel.id} reel={reel} position={index + 1} />
        ))}
      </div>
      <div className="reels__top" aria-hidden="true">
        <span className="reels__title">Reels</span>
        <span>Sveip opp</span>
      </div>
      <h1 className="visually-hidden">Reels</h1>
      <BottomNav current="reels" dark />
    </main>
  );
}

function ReelView({ reel, position }: { reel: Reel; position: number }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  function play() {
    setPlaying(true);
    void videoRef.current?.play();
  }

  return (
    <section className="reel" aria-label={`Film ${position}: ${reel.title}`}>
      {reel.video && (
        <video
          ref={videoRef}
          className="reel__media"
          src={reel.video.src}
          poster={reel.video.poster}
          preload="none"
          playsInline
          controls={playing}
          onEnded={() => setPlaying(false)}
        />
      )}
      {reel.image && <img className="reel__media" src={reel.image} alt="" />}
      {reel.art && <div className="reel__art">{reel.art}</div>}

      <div className="reel__shade" />

      {reel.video && !playing && (
        <button type="button" className="reel__play" aria-label={`Spill av: ${reel.title}`} onClick={play}>
          <Icon name="play" size={30} />
        </button>
      )}

      <div className="reel__caption">
        <div className="reel__byline">
          <span className="reel__avatar" aria-hidden="true">
            V
          </span>
          <span>vasko</span>
          {!reel.video && <span className="reel__soon">Video kommer</span>}
        </div>
        <h2>{reel.title}</h2>
        <p>{reel.text}</p>
      </div>
    </section>
  );
}
