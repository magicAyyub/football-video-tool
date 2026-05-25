# Football Video Tool

Outil personnel de découpage et organisation de séquences vidéo de football.

## État actuel : étape 1 (avec serveur HTTP local)

### Ce qui marche

- Ouvrir un fichier vidéo local (mp4, mkv, mov, avi, webm, m4v)
- **Serveur HTTP local en Rust (axum) servant les fichiers avec support byte-range** — c'est ce qui permet à la lecture vidéo de fonctionner correctement sur macOS, là où le protocole asset:// de Tauri échouait.
- Lecture avec balise `<video>` HTML5 native
- Contrôles play/pause, vitesse 0.25× → 2×
- Raccourcis clavier complets de navigation
- Frame par frame via `requestVideoFrameCallback`
- Marqueurs IN / OUT visibles dans la barre de statut
- Timecode HH:MM:SS.mmm précis

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Webview (React + TypeScript)                                │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  <video src="http://127.0.0.1:PORT/video/ID">           │  │
│  └──────────────────────────┬─────────────────────────────┘  │
└─────────────────────────────┼────────────────────────────────┘
                              │ HTTP byte-range requests
┌─────────────────────────────▼────────────────────────────────┐
│  Backend Rust (Tauri 2)                                       │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  axum HTTP server (127.0.0.1:auto-port)                 │  │
│  │  - GET /video/:id  -> stream file with byte-range       │  │
│  │  - ServerState: HashMap<id, PathBuf>                    │  │
│  └────────────────────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Commande Tauri: register_video_file(path) -> {url, id} │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

### Pourquoi ce serveur HTTP local ?

Le protocole `asset://` de Tauri **ne fonctionne pas** avec la balise `<video>` HTML5 sur macOS — bug connu et documenté (issues tauri-apps/tauri#7355, #5605, #3725). C'est aussi la solution adoptée par Cap, Spacedrive, et la plupart des apps Tauri qui font de la lecture vidéo locale.

Le serveur :
- Écoute sur `127.0.0.1` uniquement (jamais exposé sur le réseau)
- Port choisi automatiquement par l'OS au démarrage (pas de conflit)
- Support HTTP byte-range complet (essentiel pour le seek dans une vidéo de 2h)
- Les fichiers sont identifiés par un ID court, pas par leur path complet (les paths ne fuient pas dans les URLs)

## Prérequis

1. **Node.js** 20+ et **npm**
2. **Rust** (installable via [rustup.rs](https://rustup.rs))
3. **Dépendances système Tauri** selon ton OS — voir [tauri.app/start/prerequisites](https://tauri.app/start/prerequisites/)

## Lancement

```bash
# Première fois : installer les deps JS
npm install

# Lancer l'app en mode dev
npm run tauri dev
```

Le premier `npm run tauri dev` compile Rust (peut prendre 3-8 min la première fois à cause d'axum et tokio). Les fois suivantes c'est instantané.

## Raccourcis clavier

| Touche | Action |
|---|---|
| `Espace` | Play / Pause |
| `←` / `→` | -1s / +1s |
| `Shift+←` / `Shift+→` | -10s / +10s |
| `,` / `.` | Frame précédente / suivante |
| `1` / `2` / `3` / `4` | Vitesse 0.25× / 0.5× / 1× / 2× |
| `I` / `O` | Marker IN / OUT |

## Structure du projet

```
football-video-tool/
├── src/                          # Frontend React + TS
│   ├── components/
│   │   ├── VideoPlayer.tsx       # <video> natif HTML5
│   │   ├── TopBar.tsx            # Ouverture fichier (invoke Rust)
│   │   ├── StatusBar.tsx         # Timecode + markers
│   │   └── EmptyState.tsx
│   ├── hooks/useKeyboardShortcuts.ts
│   ├── stores/videoStore.ts      # Zustand
│   ├── styles/global.css
│   ├── types/
│   └── utils/format.ts
├── src-tauri/                    # Backend Rust
│   ├── src/
│   │   ├── main.rs               # entry point
│   │   ├── lib.rs                # app builder + commandes Tauri
│   │   └── server/
│   │       └── mod.rs            # serveur HTTP axum
│   ├── capabilities/default.json
│   ├── Cargo.toml
│   └── tauri.conf.json
├── package.json
└── tailwind.config.js
```

## Roadmap

- [x] Étape 1 — Squelette + lecteur vidéo + raccourcis + **serveur HTTP local**
- [ ] Étape 2 — Création de clips depuis IN/OUT, formulaire label
- [ ] Étape 3 — Persistance SQLite, bibliothèque de matchs
- [ ] Étape 4 — Timeline visuelle avec zoom
- [ ] Étape 5 — Export FFmpeg des clips
