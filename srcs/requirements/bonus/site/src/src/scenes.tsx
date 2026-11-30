import type { CSSProperties } from 'react'
import { LOGIN, SERVICES } from './config'

export type SceneProps = {
  h: number // hold progress of this scene, 0..1
  depth: number // how many times we looped through limbo
  portalRef: (el: HTMLDivElement | null) => void
  onKick: () => void
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/* ───────────── Level 0 — the host machine ───────────── */

export function Host({ h, depth, portalRef }: SceneProps) {
  const fade = clamp01(1 - h * 1.6)
  return (
    <div className="scene host">
      <header
        className="host-title"
        style={{ opacity: fade, transform: `translateY(${-h * 30}px)` }}
      >
        <p className="eyebrow">
          {depth === 0
            ? '42 · inception · bonus'
            : `rêve n°${depth} · tu es déjà passé par ici`}
        </p>
        <h1>INCEPTION</h1>
        <p className="lede">
          Une page statique, servie par un container, lancé dans une VM, qui
          tourne sur ta machine.
        </p>
      </header>

      <div className="laptop">
        <div className="laptop-lid">
          <div className="window">
            <div className="window-bar">
              <span className="dots">
                <i />
                <i />
                <i />
              </span>
              <span>QEMU/KVM — kvm.qcow2</span>
            </div>
            <div className="portal" ref={portalRef} />
          </div>
        </div>
        <div className="laptop-base" />
      </div>

      <p className="hint" style={{ opacity: fade }}>
        scrolle pour plonger ↓
      </p>
    </div>
  )
}

/* ───────────── Level 1 — the VM ───────────── */

const pad = (s: string) => s.padEnd(10)
const BOOT: { t: string; c: string; svc?: string }[] = [
  { t: `${LOGIN}@inception:~/inception$ make`, c: 'cmd' },
  { t: 'docker compose -f srcs/docker-compose.yml up -d --build', c: 'dim' },
  { t: '[+] Building 42.0s (31/31) FINISHED', c: 'dim' },
  { t: ` ✔ Network   ${pad('inception')} Created`, c: 'ok' },
  ...['mariadb', 'redis', 'wordpress', 'nginx', 'ftp', 'adminer', 'site'].map(
    (svc) => ({ t: ` ✔ Container ${pad(svc)} Started`, c: 'ok', svc }),
  ),
  { t: `${LOGIN}@inception:~/inception$ `, c: 'cmd' },
]

export function Vm({ h, portalRef }: SceneProps) {
  const shown = Math.max(1, Math.ceil(clamp01(h * 1.3) * BOOT.length))
  const lines = BOOT.slice(0, shown)
  const up = new Set(lines.map((l) => l.svc).filter(Boolean))

  return (
    <div className="scene vm">
      <div className="vm-topbar">
        <span>Activités</span>
        <span>{LOGIN}@inception</span>
        <span>42:42</span>
      </div>
      <div className="vm-body">
        <div className="term">
          <div className="window-bar">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
            <span>{LOGIN}@inception: ~/inception</span>
          </div>
          <pre>
            {lines.map((l, i) => (
              <div key={i} className={`ln ${l.c}`}>
                {l.t}
                {i === BOOT.length - 1 && <span className="caret" />}
              </div>
            ))}
          </pre>
        </div>

        <div className="net">
          <p className="net-label">réseau docker · inception</p>
          <div className="chips">
            {SERVICES.map((s) => (
              <div key={s.name} className={`chip ${up.has(s.name) ? 'up' : ''}`}>
                {s.name}
                <span className="port">{s.port}</span>
              </div>
            ))}
          </div>
          <div className={`site-card ${up.has('site') ? 'up' : ''}`}>
            <div className="card-head">
              <b>site</b>
              <span>bonus · statique</span>
            </div>
            <div className="portal" ref={portalRef} />
          </div>
        </div>
      </div>
    </div>
  )
}

/* ───────────── Level 2 — inside the container ───────────── */

const LAYERS = [
  { cmd: 'FROM alpine:3.23', note: 'base · ~8 MB' },
  { cmd: 'RUN apk add --no-cache nginx', note: '+ ~3 MB' },
  { cmd: 'COPY dist/ /var/www/html', note: '+ 214 kB · ce site' },
  { cmd: 'EXPOSE 8080', note: 'metadata' },
  { cmd: 'CMD ["nginx", "-g", "daemon off;"]', note: 'PID 1' },
]

export function Container({ h, portalRef }: SceneProps) {
  return (
    <div className="scene ctr">
      <div className="ctr-head">
        <span className="tag">container · site</span>
        <span>namespaces: pid · net · mnt · uts · ipc</span>
        <span>cgroups: cpu · memory</span>
      </div>
      <div className="ctr-body">
        <div className="layers">
          <p className="col-title">image layers</p>
          <div className="stack">
            {LAYERS.map((l, j) => {
              const v = clamp01(1.4 + h * LAYERS.length * 1.3 - j)
              return (
                <div
                  key={l.cmd}
                  className="layer"
                  style={{ opacity: v, transform: `translateX(${(1 - v) * -40}px)` }}
                >
                  {l.cmd}
                  <small>{l.note}</small>
                </div>
              )
            })}
          </div>
        </div>

        <div className="browser">
          <div className="window-bar">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
            <span>/var/www/html/index.html</span>
          </div>
          <div className="portal" ref={portalRef} />
        </div>

        <div className="procs" style={{ opacity: clamp01(h * 3) }}>
          <p className="col-title">ps aux</p>
          <pre>
            {'PID USER     CMD\n'}
            {'  1 root     nginx: master\n'}
            {'  7 nginx    nginx: worker\n'}
            {'  8 nginx    nginx: worker\n'}
          </pre>
          <p className="col-title" style={{ marginTop: 24 }}>
            hostname
          </p>
          <pre>{'3f9c2a1e42b0'}</pre>
          <p className="aside">
            Pour lui, nginx est seul au monde : PID 1, son propre réseau, son
            propre /. Ce n'est pas une VM, c'est un processus avec des œillères.
          </p>
        </div>
      </div>
    </div>
  )
}

/* ───────────── Level 3 — limbo ───────────── */

function Top({ depth }: { depth: number }) {
  const wobble = 1.5 + Math.min(depth, 6) * 2.5
  return (
    <div className="top" style={{ '--wobble': `${wobble}deg` } as CSSProperties}>
      <div className="top-spin">
        <div className="top-handle" />
        <div className="top-cone" />
      </div>
      <div className="top-shadow" />
      <p className="top-caption">{depth < 3 ? 'elle tourne…' : 'elle vacille…'}</p>
    </div>
  )
}

export function Limbo({ h, depth, portalRef, onKick }: SceneProps) {
  const v = clamp01(h * 2.5)
  return (
    <div className="scene limbo">
      <div className="limbo-text" style={{ opacity: 0.25 + v * 0.75 }}>
        <p className="eyebrow">niveau 3 · limbes</p>
        <h2>
          Tu es dans le serveur
          <br />
          qui t'affiche cette page.
        </h2>
        <p className="path">
          ta machine → VM → container → nginx → index.html → <b>toi</b>
        </p>
        <p className="limbo-p">
          Ce fichier HTML vit dans le container que tu viens de traverser. Et ce
          que nginx sert, c'est… ce que tu regardes. Continue de scroller et tu
          replonges. Encore. Et encore.
        </p>
        <button className="kick" onClick={onKick}>
          ⚡ kick — se réveiller
        </button>
      </div>

      <div className="limbo-right">
        <Top depth={depth} />
        <div className="mini">
          <div className="window-bar">
            <span>🔒 https://{LOGIN}.42.fr</span>
          </div>
          <div className="portal" ref={portalRef} />
        </div>
      </div>
    </div>
  )
}
