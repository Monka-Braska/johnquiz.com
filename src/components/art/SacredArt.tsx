import { useId, type ReactElement } from 'react'
import type { ArtVariant } from '@/types'

interface ArtProps {
  variant: ArtVariant
  className?: string
  /** Decorative art is hidden from assistive tech unless a label is provided. */
  label?: string
}

type SceneProps = { id: string }

function Sunrise({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F8E2BC" />
          <stop offset="45%" stopColor="#F0B987" />
          <stop offset="100%" stopColor="#C97A5E" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF7DF" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#FFE3A8" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#FFE3A8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-sky)`} />
      <circle cx="286" cy="118" r="132" fill={`url(#${id}-glow)`} />
      <circle cx="286" cy="118" r="42" fill="#FFF3D2" />
      <g stroke="#FFE8BF" strokeWidth="1.4" opacity="0.55" strokeLinecap="round">
        <path d="M286 48v-16M232 70l-11-11M340 70l11-11M214 118h-16M358 118h16" />
      </g>
      <path d="M0 190c46-22 92-30 138-18 42-22 92-26 132-8 44-14 90-10 130 8v88H0z" fill="#7C8A6C" opacity="0.85" />
      <path d="M0 210c52-22 104-24 156-8 46-18 96-20 138-4 38-10 76-8 106 4v58H0z" fill="#476152" />
      <path d="M0 234c58-16 116-18 176-4 50-12 100-12 148 0 28 6 54 8 76 4v26H0z" fill="#1F3D32" />
      <g stroke="#2A3B33" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.7">
        <path d="M92 74c5-5 10-5 15 0M108 66c4-4 8-4 12 0M62 96c4-4 8-4 12 0" />
      </g>
    </>
  )
}

function StillWaters({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D7E4DC" />
          <stop offset="70%" stopColor="#F1E7CF" />
          <stop offset="100%" stopColor="#E8D2AC" />
        </linearGradient>
        <linearGradient id={`${id}-water`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3E6C60" />
          <stop offset="100%" stopColor="#173833" />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-sky)`} />
      <circle cx="122" cy="92" r="34" fill="#FBEBC8" />
      <circle cx="122" cy="92" r="70" fill="#FBEBC8" opacity="0.25" />
      <path d="M0 140c50-30 96-38 142-22 38-18 80-22 122-8 48-22 94-18 136 2v42H0z" fill="#6F8674" />
      <path d="M0 152c46-16 96-18 144-4 52-16 102-16 146 0 40-8 78-6 110 6v16H0z" fill="#3F5F50" />
      <rect y="150" width="400" height="110" fill={`url(#${id}-water)`} />
      <ellipse cx="122" cy="158" rx="44" ry="6" fill="#FBEBC8" opacity="0.35" />
      <g stroke="#CFE0D6" strokeLinecap="round" opacity="0.4">
        <path d="M122 178h44M108 192h52M128 206h34M96 222h50" strokeWidth="2" />
        <path d="M268 172h52M282 188h44M260 204h34" strokeWidth="1.6" opacity="0.6" />
        <path d="M28 236h56M300 236h48" strokeWidth="1.6" opacity="0.5" />
      </g>
      <g stroke="#142C26" strokeWidth="2.2" fill="none" strokeLinecap="round">
        <path d="M332 252c-4-26 2-48 10-70M342 250c2-22 8-38 18-52M360 252c0-16 4-28 12-38" />
        <path d="M338 196c8 2 14 8 16 18M356 206c6 0 10 4 12 10" />
      </g>
      <path d="M0 252c40-10 80-12 124-4 56-8 120-8 180 0 34 4 66 6 96 2v10H0z" fill="#0F2622" />
    </>
  )
}

function OliveBranch({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F1E9D8" />
          <stop offset="100%" stopColor="#D3DDC9" />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-bg)`} />
      <circle cx="300" cy="64" r="86" fill="#F5E2BC" opacity="0.7" />
      <circle cx="70" cy="210" r="110" fill="#C3D2B7" opacity="0.45" />
      <path d="M36 232C104 186 178 148 372 44" stroke="#4E5F3E" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M118 190c20-34 26-64 18-96M196 150c30-8 56-8 82 6M270 108c10-26 10-48 2-68" stroke="#5C6E49" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <g fill="#6F8558">
        <ellipse cx="140" cy="96" rx="8" ry="26" transform="rotate(24 140 96)" />
        <ellipse cx="170" cy="118" rx="8" ry="24" transform="rotate(70 170 118)" />
        <ellipse cx="238" cy="140" rx="8" ry="24" transform="rotate(105 238 140)" />
        <ellipse cx="282" cy="108" rx="8" ry="24" transform="rotate(60 282 108)" />
        <ellipse cx="312" cy="82" rx="7" ry="20" transform="rotate(20 312 82)" />
        <ellipse cx="220" cy="160" rx="7" ry="22" transform="rotate(140 220 160)" />
      </g>
      <g fill="#8AA173">
        <ellipse cx="156" cy="146" rx="7" ry="22" transform="rotate(150 156 146)" />
        <ellipse cx="196" cy="116" rx="7" ry="20" transform="rotate(40 196 116)" />
        <ellipse cx="322" cy="58" rx="7" ry="20" transform="rotate(-30 322 58)" />
        <ellipse cx="96" cy="206" rx="7" ry="22" transform="rotate(35 96 206)" />
      </g>
      <g fill="#2E3D2C">
        <circle cx="118" cy="112" r="7" />
        <circle cx="262" cy="134" r="7" />
        <circle cx="300" cy="96" r="6" />
        <circle cx="164" cy="162" r="6" />
      </g>
    </>
  )
}

function Lamp({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0F1F1A" />
          <stop offset="100%" stopColor="#22443A" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFE6A8" stopOpacity="0.85" />
          <stop offset="45%" stopColor="#F2C979" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#F2C979" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-bg)`} />
      <g fill="#F6E8C5" opacity="0.5">
        <circle cx="52" cy="46" r="1.4" />
        <circle cx="110" cy="30" r="1" />
        <circle cx="330" cy="38" r="1.4" />
        <circle cx="368" cy="92" r="1" />
        <circle cx="36" cy="120" r="1" />
      </g>
      <circle cx="200" cy="152" r="150" fill={`url(#${id}-glow)`} />
      <path d="M200 0v52" stroke="#B99355" strokeWidth="2.5" />
      <path d="M150 96c12-16 88-16 100 0l-10 8h-80z" fill="#3A2E1F" />
      <path d="M168 96c14-10 50-10 64 0" stroke="#E9C67F" strokeWidth="2" fill="none" />
      <path d="M170 100h60c-2 22-14 38-30 44-16-6-28-22-30-44z" fill="#D9AE62" />
      <path d="M170 100h60c-1 8-4 14-8 20h-44c-4-6-7-12-8-20z" fill="#B98D3E" opacity="0.6" />
      <g fill="#FFE7AE">
        <path d="M200 74c9 10 14 18 14 27 0 9-6 15-14 15s-14-6-14-15c0-9 5-17 14-27z" />
      </g>
      <circle cx="200" cy="108" r="5" fill="#FFF8E4" />
      <g stroke="#F6D58B" strokeWidth="1.6" strokeLinecap="round" opacity="0.5">
        <path d="M200 60v-10M174 68l-8-9M226 68l8-9M156 92h-12M244 92h12" />
      </g>
      <path d="M186 144c4 26 8 46 14 60 6-14 10-34 14-60z" fill="#F6D58B" opacity="0.16" />
    </>
  )
}

function MountainPath({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E9E3D3" />
          <stop offset="60%" stopColor="#CFDAD2" />
          <stop offset="100%" stopColor="#B7C8BD" />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-sky)`} />
      <circle cx="304" cy="70" r="30" fill="#F8EAC8" />
      <circle cx="304" cy="70" r="58" fill="#F8EAC8" opacity="0.3" />
      <path d="M0 176 78 84l52 58 44-38 70 72 56-52 100 92v44H0z" fill="#9BAEA3" opacity="0.7" />
      <path d="M78 84l18 20-12 3-10-11-12 12-8-4z" fill="#F4F1E8" opacity="0.8" />
      <path d="M0 208 70 138l58 50 52-34 70 50 60-36 90 48v44H0z" fill="#5C7668" />
      <path d="M0 232c64-22 120-26 172-8 38-16 88-18 138-4 34 8 64 10 90 4v36H0z" fill="#274438" />
      <path d="M212 260c4-20 22-32 14-46-7-13-34-16-24-32 8-14 36-10 44-24" stroke="#EADFC8" strokeWidth="9" strokeLinecap="round" fill="none" opacity="0.9" />
      <path d="M212 260c4-20 22-32 14-46-7-13-34-16-24-32 8-14 36-10 44-24" stroke="#C9B897" strokeWidth="2" strokeLinecap="round" fill="none" strokeDasharray="3 8" />
      <ellipse cx="150" cy="182" rx="90" ry="8" fill="#FFFFFF" opacity="0.18" />
    </>
  )
}

function Dove({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D7E5E1" />
          <stop offset="60%" stopColor="#EFE7D6" />
          <stop offset="100%" stopColor="#E7CFA9" />
        </linearGradient>
        <radialGradient id={`${id}-light`} cx="50%" cy="20%" r="70%">
          <stop offset="0%" stopColor="#FFF8E6" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#FFF8E6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-sky)`} />
      <rect width="400" height="260" fill={`url(#${id}-light)`} />
      <g stroke="#FFF6DF" strokeWidth="2" opacity="0.45" strokeLinecap="round">
        <path d="M200 0 110 260M200 0l30 260M200 0 290 260M200 0 40 260M200 0l122 260" />
      </g>
      <g transform="translate(200 128)">
        <path d="M-68 14c22-30 56-38 88-26 10-14 26-24 42-26-6 10-6 18-2 26 14 2 26 10 34 22-18 2-32 8-44 18-14 16-34 24-58 22-24-2-44-12-60-36z" fill="#FDFBF5" />
        <path d="M-20-12c8-22 34-34 58-28-10 8-14 18-12 30-18-6-32-6-46-2z" fill="#EFE8D8" />
        <path d="M-68 14c-20 4-38 0-54-10 12-4 22-10 30-18 8 10 16 20 24 28z" fill="#E9E1D0" />
        <path d="M60 38c14 6 26 4 36-4-10 0-18-2-26-8" fill="none" stroke="#5F7B52" strokeWidth="3.2" strokeLinecap="round" />
        <ellipse cx="80" cy="50" rx="7" ry="3.4" transform="rotate(-28 80 50)" fill="#6F8B5E" />
        <ellipse cx="90" cy="42" rx="7" ry="3.4" transform="rotate(22 90 42)" fill="#7E996C" />
        <circle cx="56" cy="8" r="2.6" fill="#3A4A41" />
      </g>
    </>
  )
}

function OpenBook({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EFE4CE" />
          <stop offset="100%" stopColor="#D8C7A5" />
        </linearGradient>
        <linearGradient id={`${id}-ray`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#FFF6DE" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFF6DE" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-bg)`} />
      <g opacity="0.85">
        <path d="M200 150 148 0h104z" fill={`url(#${id}-ray)`} />
        <path d="M200 150 78 0h52z" fill={`url(#${id}-ray)`} opacity="0.6" />
        <path d="M200 150l122-150h-52z" fill={`url(#${id}-ray)`} opacity="0.6" />
        <path d="M200 150 20 40l32-22z" fill={`url(#${id}-ray)`} opacity="0.4" />
        <path d="M200 150l180-110-32-22z" fill={`url(#${id}-ray)`} opacity="0.4" />
      </g>
      <g transform="translate(0 12)">
        <path d="M48 170c50-22 102-22 152 0 50-22 102-22 152 0v52c-50-18-102-18-152 0-50-18-102-18-152 0z" fill="#3B2E22" />
        <path d="M60 162c46-20 94-20 140 0 46-20 94-20 140 0v48c-46-16-94-16-140 0-46-16-94-16-140 0z" fill="#FBF6EA" />
        <path d="M200 162v48" stroke="#C9B797" strokeWidth="2.4" />
        <g stroke="#B9A786" strokeWidth="1.6" strokeLinecap="round" opacity="0.75">
          <path d="M82 176c34-11 68-11 100-1M82 188c34-11 68-11 100-1M82 200c28-9 56-9 84-3" />
          <path d="M218 175c32-10 66-10 100 1M218 187c32-10 66-10 100 1M218 199c28-6 56-6 84 3" />
        </g>
      </g>
    </>
  )
}

function MustardSeed({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E9E5D3" />
          <stop offset="100%" stopColor="#C9D5C2" />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-bg)`} />
      <circle cx="316" cy="62" r="34" fill="#F7E6BC" />
      <circle cx="316" cy="62" r="66" fill="#F7E6BC" opacity="0.3" />
      <path d="M0 214c70-26 140-30 204-10 64-18 126-16 196 8v48H0z" fill="#8B7A5C" />
      <path d="M0 238c62-18 126-20 188-4 68-14 136-12 212 6v20H0z" fill="#55462F" />
      <path d="M200 250c-4-44 2-84 12-124" stroke="#3B6045" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M212 128c30-4 52-22 58-52-32-2-56 16-58 52z" fill="#5E8A63" />
      <path d="M204 160c-30 0-54-16-64-44 30-6 56 10 64 44z" fill="#4C7554" />
      <path d="M212 128c8-18 4-36-8-50M204 160c-10-14-24-22-40-26" stroke="#2F5039" strokeWidth="1.6" fill="none" opacity="0.7" />
      <ellipse cx="168" cy="236" rx="7" ry="5" transform="rotate(-24 168 236)" fill="#2E2519" />
      <ellipse cx="186" cy="228" rx="6" ry="4" transform="rotate(18 186 228)" fill="#3A2F20" />
      <circle cx="200" cy="248" r="26" fill="#F3E2B4" opacity="0.22" />
    </>
  )
}

function Shepherd({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2E4250" />
          <stop offset="45%" stopColor="#B7795B" />
          <stop offset="78%" stopColor="#EDB781" />
          <stop offset="100%" stopColor="#F5D6A6" />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-sky)`} />
      <circle cx="120" cy="152" r="40" fill="#FBE5B8" />
      <circle cx="120" cy="152" r="86" fill="#FBE5B8" opacity="0.22" />
      <path d="M0 190c50-24 100-28 150-12 56-20 112-20 160-2 34-12 64-12 90-2v86H0z" fill="#3B4A40" />
      <path d="M0 224c70-18 140-18 204-2 70-12 138-10 196 6v32H0z" fill="#182A24" />
      <g fill="#13211C">
        <circle cx="212" cy="170" r="11" />
        <path d="M198 182c4-10 24-10 28 0l4 46h-36z" />
        <path d="M196 186l-12 22M228 186l14 18" stroke="#13211C" strokeWidth="6" strokeLinecap="round" />
        <path d="M240 170 246 250" stroke="#13211C" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M246 170c-10-8-18-10-26-8" stroke="#13211C" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <g transform="translate(286 212)">
          <ellipse cx="0" cy="0" rx="24" ry="14" />
          <circle cx="-22" cy="-8" r="8" />
          <path d="M-4 12v14M10 12v14" stroke="#13211C" strokeWidth="4" />
        </g>
        <g transform="translate(322 226) scale(0.78)">
          <ellipse cx="0" cy="0" rx="24" ry="14" />
          <circle cx="-22" cy="-8" r="8" />
          <path d="M-4 12v14M10 12v14" stroke="#13211C" strokeWidth="4" />
        </g>
        <g transform="translate(88 222) scale(0.9)">
          <ellipse cx="0" cy="0" rx="24" ry="14" />
          <circle cx="-22" cy="-8" r="8" />
          <path d="M-4 12v14M10 12v14" stroke="#13211C" strokeWidth="4" />
        </g>
      </g>
    </>
  )
}

function Vine({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#12241D" />
          <stop offset="100%" stopColor="#27493B" />
        </linearGradient>
        <radialGradient id={`${id}-light`} cx="72%" cy="18%" r="60%">
          <stop offset="0%" stopColor="#F3D9A0" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#F3D9A0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}-bg)`} />
      <rect width="400" height="260" fill={`url(#${id}-light)`} />
      <path d="M-10 250C60 200 40 138 108 110c58-24 76-58 124-74 36-12 68-10 100 6" stroke="#7A5B40" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M108 110c44 6 78 32 96 76M232 36c-10 34-6 64 12 94M232 36c28-4 52 2 74 20" stroke="#7A5B40" strokeWidth="4" fill="none" strokeLinecap="round" />
      <g fill="#6E9865">
        <path d="M92 118c-22-24-26-46-18-66 20 12 30 34 18 66z" />
        <path d="M148 96c8-30 26-48 50-52-2 26-20 46-50 52z" />
        <path d="M256 112c24-18 48-22 70-12-14 20-38 28-70 12z" />
        <path d="M286 64c6-24 22-40 44-44-2 22-18 38-44 44z" />
        <path d="M52 196c-24-10-40-28-44-52 24 4 42 22 44 52z" />
      </g>
      <g fill="#8DB181">
        <path d="M206 150c-20 6-38 2-52-10 16-10 36-8 52 10z" />
        <path d="M310 130c20 2 36 12 46 30-20 4-38-6-46-30z" />
        <path d="M60 214c20 2 36 14 44 32-20 2-38-10-44-32z" />
      </g>
      <g fill="#7C5C92">
        <circle cx="282" cy="160" r="10" />
        <circle cx="302" cy="168" r="10" />
        <circle cx="292" cy="180" r="10" />
        <circle cx="312" cy="186" r="9" />
        <circle cx="282" cy="182" r="9" />
        <circle cx="298" cy="196" r="9" />
        <circle cx="296" cy="174" r="8" fill="#9272A8" />
      </g>
    </>
  )
}

const SCENES: Record<ArtVariant, (props: SceneProps) => ReactElement> = {
  sunrise: Sunrise,
  'still-waters': StillWaters,
  'olive-branch': OliveBranch,
  lamp: Lamp,
  'mountain-path': MountainPath,
  dove: Dove,
  'open-book': OpenBook,
  'mustard-seed': MustardSeed,
  shepherd: Shepherd,
  vine: Vine,
}

/** Hand-crafted, offline-friendly devotional illustrations. */
export function SacredArt({ variant, className = '', label }: ArtProps) {
  const rawId = useId()
  const id = `art${rawId.replace(/[^a-zA-Z0-9]/g, '')}`
  const Scene = SCENES[variant] ?? Sunrise
  return (
    <svg
      viewBox="0 0 400 260"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <Scene id={id} />
    </svg>
  )
}
