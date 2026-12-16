# Our 2026, month by month

Public website: https://kevinacasey.github.io/wrapped2026/

The calendar has four columns and three rows. Start plays January through December; selecting a month starts there. Willow is a separate bonus album. Photos fade in/out about every 2.9 seconds, with optional animated location labels. Prev/Next move immediately; Pause stops the photos while music continues. The music begins from a Start/month click.

## Add photos

The local source folders are `photos/january/` through `photos/december/`, plus `photos/willow/`.

Each folder has a `titles.txt` file:

```text
IMG_1234.jpg | A weekend away | Portland, Maine
IMG_5678.HEIC | Our favorite dinner | Boston, Massachusetts
IMG_9012.jpg | Just a title
IMG_3456.jpg | | A location without a title
```

Locations are the optional third field; no GPS lookup is performed. They slide onto the photo after it fades in. Titles and locations are displayed exactly as entered. File order determines slideshow order; unlisted photos appear afterward in filename order, without labels. Filenames match regardless of capitalization. Blank lines and comments beginning with # are ignored.

Then run from this project folder:

```powershell
python -m pip install -r requirements-tools.txt
python tools/build_gallery.py
```

For iPhone HEIC files, also install `pillow-heif`. The builder fixes orientation, resizes copies for the web, and strips embedded metadata. Originals are ignored by Git; the generated photos, captions, and locations are public.

Commit and push the generated `assets/photos/`, `assets/gallery.json`, and title changes to `main`. GitHub Pages updates automatically.

## Test images

With no real photos built, the site uses clearly labeled test illustrations and sample locations. Once any real photo is built, all sample images are disabled; empty months show a short placeholder before continuing. Willow plays separately and does not interrupt January–December.

## Customize or preview

Edit `content.js` for month fonts/colors, photo timing, and an optional replacement music file. The built-in original instrumental requires no music account.

```powershell
python -m http.server 5196 --bind 127.0.0.1
```

Open http://127.0.0.1:5196.

## Checks

```powershell
python -m unittest discover -s tests -p "test_*.py"
npm install
npx playwright install chromium
npm test
```
