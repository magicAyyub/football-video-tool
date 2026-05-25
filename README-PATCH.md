# Patch v0.3 — Le VRAI fix : serveur HTTP local en Rust

## Diagnostic confirmé

Le code d'erreur dans la console (`code: 4, networkState: 3`) est `MEDIA_ERR_SRC_NOT_SUPPORTED`. Cela confirme un bug Tauri connu sur macOS : le protocole `asset://` **ne fonctionne pas** avec la balise `<video>` HTML5 native. Référence : tauri-apps/tauri#7355, #5605, #3725.

Le fichier vidéo est parfait (H.264 + AAC + MP4 standard), c'est l'URL `asset://localhost/...` que WebKit refuse de jouer en vidéo.

## La solution

On lance un **mini serveur HTTP local en Rust (axum)** au démarrage de l'app. Le frontend appelle une commande Tauri pour enregistrer un fichier vidéo, qui renvoie une URL `http://127.0.0.1:PORT/video/ID`. La balise `<video>` charge cette URL HTTP standard, avec support complet des byte-ranges (essentiel pour le seek dans une vidéo de 2h).

C'est l'approche utilisée par **Cap, Spacedrive**, et confirmée dans la discussion officielle Tauri (#15171) comme "the path most live video in Tauri apps end up on".

## Fichiers à remplacer

| Fichier du patch | À mettre dans |
|---|---|
| `src/main.tsx` | `src/main.tsx` (StrictMode désactivé) |
| `src/components/VideoPlayer.tsx` | `src/components/VideoPlayer.tsx` |
| `src/components/TopBar.tsx` | `src/components/TopBar.tsx` |
| `src/components/EmptyState.tsx` | `src/components/EmptyState.tsx` |
| `src-tauri/Cargo.toml` | `src-tauri/Cargo.toml` (ajout axum + tokio-util + tower) |
| `src-tauri/src/lib.rs` | `src-tauri/src/lib.rs` |
| `src-tauri/src/server/mod.rs` | `src-tauri/src/server/mod.rs` (NOUVEAU fichier) |
| `README.md` | `README.md` |

## Étapes

1. **Crée le dossier `src-tauri/src/server`** s'il n'existe pas, puis copie `mod.rs` dedans.

2. Remplace les autres fichiers selon le tableau.

3. **Très important — recompile Rust depuis zéro :**
   ```bash
   cd src-tauri
   cargo clean
   cd ..
   ```

4. Relance :
   ```bash
   npm run tauri dev
   ```
   La première compile va prendre 3-8 min (axum + tokio + tower à compiler). Patience.

5. Ouvre les DevTools (Cmd+Option+I) **avant** de charger une vidéo.

## Ce que tu devrais voir dans les logs

### Côté terminal Rust (où tu as lancé `npm run tauri dev`)
```
[server] HTTP local démarré sur 127.0.0.1:54321  (le port sera différent)
[setup] serveur HTTP local prêt sur port 54321
[register_video_file] /Users/ayouba/Downloads/PSG_vs_... -> http://127.0.0.1:54321/video/vXXXXXX
```

### Côté DevTools de l'app
```
[TopBar] fichier sélectionné : /Users/ayouba/Downloads/PSG_vs_...
[TopBar] URL HTTP locale : http://127.0.0.1:54321/video/vXXXXXX
[VideoPlayer] mount avec src: http://127.0.0.1:54321/video/vXXXXXX
[VideoPlayer] loadstart
[VideoPlayer] loadedmetadata { duration: 6360, videoWidth: 1920, videoHeight: 1080 }
[VideoPlayer] canplay
```

Et la vidéo devrait s'afficher.

## Si ça compile mais que la vidéo refuse encore

Très peu probable, mais si ça arrive, copie-moi :
- Les logs du terminal Rust
- Les logs de la console DevTools
- Le tab Network des DevTools : tu devrais voir des requêtes GET vers `127.0.0.1:PORT/video/...` avec un statut 200 ou 206

## Pourquoi cette approche

- C'est ce que font tous les apps Tauri qui font de la vidéo locale
- Le serveur n'écoute que sur 127.0.0.1, donc aucun risque sécurité
- Port choisi auto par l'OS, pas de conflit possible
- Les paths utilisateurs n'apparaissent pas dans les URLs (juste des IDs courts)
- Support byte-range = seek instantané dans une vidéo de 2h
- 100% en Rust, conforme à ta contrainte
- Apprentissage : tu pratiques axum, tokio, tower, le streaming HTTP — du vrai backend Rust moderne

## Prochaine étape

Si la vidéo s'affiche enfin, on enchaîne **étape 2** : timeline custom + création de clips depuis IN/OUT + sauvegarde SQLite. Ce sera nettement plus rapide maintenant qu'on a une vraie base technique solide.
