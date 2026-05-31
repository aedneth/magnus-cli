---
type: resource
created: 2026-04-28
modified: 2026-05-04
tags: [yt-dlp, linux, pop-os, bash, youtube, tiktok, instagram, media-downloader]
status: active
platform: Pop!_OS / Linux (Bash)
related: ["[[MOC-Tools-and-Resources]]"]
---

# Universal Media Downloader — yt-dlp

Función Bash `yt` que detecta la plataforma automáticamente y guarda en carpeta correcta. Más `yts` para soundtracks.

━━━

## Instalación

```bash
sudo apt install ffmpeg
pip install yt-dlp
# o
sudo apt install yt-dlp
```

## Estructura de carpetas

```
~/Music/YT Music/General/      ← YouTube Music
~/Music/YT Music/Soundtracks/  ← yts command
~/Videos/YouTube/
~/Videos/TikTok/
~/Videos/Instagram/
~/Videos/Twitter/
~/Videos/Other/
```

## Agregar a `~/.bashrc`

```bash
# -------- UNIVERSAL MEDIA DOWNLOADER --------

yt () {
    URL="$1"

    if [[ -z "$URL" ]]; then
        echo "Usage: yt URL"
        return 1
    fi

    mkdir -p "$HOME/Videos/YouTube"
    mkdir -p "$HOME/Videos/TikTok"
    mkdir -p "$HOME/Videos/Instagram"
    mkdir -p "$HOME/Videos/Twitter"
    mkdir -p "$HOME/Videos/Other"
    mkdir -p "$HOME/Music/YT Music/General"

    if [[ "$URL" == *"music.youtube.com"* ]]; then

        yt-dlp -x --audio-format mp3 \
        --embed-metadata \
        --embed-thumbnail \
        --restrict-filenames \
        --no-playlist \
        -o "$HOME/Music/YT Music/General/%(artist,channel,uploader)s/%(title).80s.%(ext)s" \
        "$URL"

    elif [[ "$URL" == *"youtube.com"* ]] || [[ "$URL" == *"youtu.be"* ]]; then

        yt-dlp -f "bv*+ba/b" \
        --restrict-filenames \
        --no-playlist \
        -o "$HOME/Videos/YouTube/%(uploader)s/%(title).80s.%(ext)s" \
        "$URL"

    elif [[ "$URL" == *"tiktok.com"* ]]; then

        yt-dlp -f "bv*+ba/b" \
        --restrict-filenames \
        --no-playlist \
        -o "$HOME/Videos/TikTok/%(uploader)s_%(id)s.%(ext)s" \
        "$URL"

    elif [[ "$URL" == *"instagram.com"* ]]; then

        yt-dlp -f "bv*+ba/b" \
        --restrict-filenames \
        --no-playlist \
        -o "$HOME/Videos/Instagram/%(uploader)s_%(id)s.%(ext)s" \
        "$URL"

    elif [[ "$URL" == *"twitter.com"* ]] || [[ "$URL" == *"x.com"* ]]; then

        yt-dlp -f "bv*+ba/b" \
        --restrict-filenames \
        --no-playlist \
        -o "$HOME/Videos/Twitter/%(uploader)s_%(id)s.%(ext)s" \
        "$URL"

    else

        yt-dlp -f "bv*+ba/b" \
        --restrict-filenames \
        --no-playlist \
        -o "$HOME/Videos/Other/%(title).80s.%(ext)s" \
        "$URL"

    fi
}

# -------- YT MUSIC SOUNDTRACKS --------

yts () {
    URL="$1"

    if [[ -z "$URL" ]]; then
        echo "Usage: yts URL"
        return 1
    fi

    mkdir -p "$HOME/Music/YT Music/Soundtracks"

    yt-dlp -x --audio-format mp3 \
    --embed-metadata \
    --embed-thumbnail \
    --restrict-filenames \
    --no-playlist \
    -o "$HOME/Music/YT Music/Soundtracks/%(title).80s.%(ext)s" \
    "$URL"
}
```

Aplicar cambios: `source ~/.bashrc`

## Uso

```bash
yt "https://music.youtube.com/watch?v=..."    # → Music/YT Music/General
yt "https://www.youtube.com/watch?v=..."      # → Videos/YouTube
yt "https://www.tiktok.com/@user/video/..."   # → Videos/TikTok
yt "https://www.instagram.com/reel/..."       # → Videos/Instagram
yts "https://music.youtube.com/watch?v=..."   # → Music/YT Music/Soundtracks
```

## Gotcha crítico

`music.youtube.com` debe evaluarse ANTES que `youtube.com` en el if/elif. Si se invierte el orden, los links de YouTube Music se clasifican incorrectamente como videos.

## Siempre entre comillas

URLs con `&` deben ir entre comillas, o el shell interpreta `&` como background execution.
