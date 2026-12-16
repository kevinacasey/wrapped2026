# 2026 Wrapped!!!

Website: https://kevinacasey.github.io/wrapped2026/

Start plays January through December. A month button starts at that month; Willow plays separately. Photos fade about every 2.9 seconds. Prev/Next change photos immediately, Pause stops the slideshow, and Home returns to the calendar. Music starts from the first Start/month click.

## Photos and captions

Put photos in `photos/january/` through `photos/december/`, or `photos/willow/`. Name them `jan1.jpg`, `jan2.jpg`, `feb1.jpg`, etc. Photos play in numeric filename order: jan1, jan2, jan10.

Edit the single `captions.csv` file in the project root:

```csv
filename,caption,location
jan1,Your first caption,
jan2,"A caption, including a comma","Boston, MA"
feb1.jpg,Another caption,
willow1,Willow,
```

The required columns are `filename` and `caption`. `location` is optional; when supplied, it animates onto the photo as plain text. Captions appear below photos.

- Filenames work with or without an extension, regardless of capitalization.
- Quote text containing commas; spreadsheet software does this when exporting CSV.
- CSV row order does not change photo order.
- For duplicate filenames in different months, use `january/image1.jpg`.
- Missing captions leave the photo unlabeled.

Build the website copies:

```powershell
python -m pip install -r requirements-tools.txt
python tools/build_gallery.py
```

For HEIC files, also install `pillow-heif`. The builder fixes orientation, resizes copies, and strips embedded metadata. Originals remain local; generated copies, captions, and any locations are public.

Commit and push `captions.csv`, `assets/gallery.json`, and `assets/photos/` to update GitHub Pages.

## Preview

```powershell
python -m http.server 5196 --bind 127.0.0.1
```

Open http://127.0.0.1:5196. Until any real photos are built, labeled test illustrations are used. Adding real photos disables all test images. Edit `content.js` for colors, timing, or a replacement music file.

## Checks

```powershell
python -m unittest discover -s tests -p "test_*.py"
npm install
npx playwright install chromium
npm test
```
