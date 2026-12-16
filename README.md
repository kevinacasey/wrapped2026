# Our 2026, on repeat

A phone-first, tap-through year in review: meals, trips, Willow, and events. The opening button starts an original instrumental. Music can be muted, chapters can be opened from the wordmark, and photos can be navigated with Next/Back or horizontal swipes.

## Add your photos and titles

Put original photos in these local folders:

```text
photos/meals/
photos/trips/
photos/willow/
photos/events/
```

Each folder has a `titles.txt` file. Add one line per photo:

```text
IMG_1234.jpg | Our favorite dinner
IMG_5678.HEIC | The view was worth it
```

The file listing controls photo order. Unlisted photos appear afterward without a caption. Filenames match without regard to capitalization. Blank lines and lines starting with `#` are ignored.

Then run:

```powershell
python -m pip install -r requirements-tools.txt
python tools/build_gallery.py
```

For iPhone HEIC files, also install `pillow-heif`. The build corrects orientation, makes web-sized copies, and removes embedded metadata. Original photos are ignored by Git; only the optimized copies and captions are published. Both the website and its GitHub repository are public.

## Preview

```powershell
python -m http.server 5196 --bind 127.0.0.1
```

Open http://127.0.0.1:5196. Edit `content.js` for story wording. Set `music.source` there to a relative audio file path to replace the original instrumental.

## Publish

Commit the generated photos, `assets/gallery.json`, and any title changes, then push `main`. GitHub Pages serves the repository root. No server or paid hosting is required.
