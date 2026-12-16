"""Build browser-ready photos from monthly folders and optional titles/locations."""
import argparse
import hashlib
import io
import json
import re
from pathlib import Path
from PIL import Image, ImageOps, ImageCms

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = ('january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'willow')
EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.avif'}

def read_titles(path):
    titles = {}
    if not path.exists(): return titles
    for line_number, line in enumerate(path.read_text(encoding='utf-8-sig').splitlines(), 1):
        line = line.strip()
        if not line or line.startswith('#'): continue
        parts = line.split('|', 2) if '|' in line else re.split(r'\t+|\s+=\s+|\s+-\s+|:\s+', line, maxsplit=1)
        parts = [part.strip() for part in parts]
        if len(parts) not in (2, 3) or not parts[0] or not any(parts[1:]):
            raise ValueError(f'{path}: line {line_number}: use PHOTO_FILENAME | Title | Optional location')
        name, title = parts[:2]
        location = parts[2] if len(parts) == 3 else ''
        if '/' in name or '\\' in name: raise ValueError(f'{path}: use a photo filename without folders on line {line_number}')
        if name.casefold() in titles: raise ValueError(f'{path}: duplicate photo title on line {line_number}: {name}')
        titles[name.casefold()] = {'title': title, 'location': location}
    return titles

def natural_key(path):
    return [int(part) if part.isdigit() else part.casefold() for part in re.split(r'(\d+)', path.name)]

def prepare_photo(source, target):
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original)
        profile = image.info.get('icc_profile')
        if profile:
            try: image = ImageCms.profileToProfile(image, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile('sRGB'), outputMode='RGB')
            except (ImageCms.PyCMSError, OSError, ValueError): image = image.convert('RGB')
        elif image.mode not in ('RGB', 'RGBA'): image = image.convert('RGB')
        image.thumbnail((1800, 1800), Image.Resampling.LANCZOS)
        # Metadata is intentionally not copied into the published version.
        image.info.clear()
        image.save(target, 'WEBP', quality=86, method=6, exif=b'', xmp=b'')
        return image.width, image.height

def build(root=ROOT):
    root = Path(root).resolve()
    gallery = {'version': 2, 'albums': {}}
    warnings, outputs = [], []
    has_heif = any(p.suffix.lower() in {'.heic', '.heif'} for category in CATEGORIES for p in (root/'photos'/category).glob('*'))
    if has_heif:
        try:
            from pillow_heif import register_heif_opener
            register_heif_opener(thumbnails=False)
        except ImportError as error:
            raise RuntimeError('HEIC photos found. Install support with: python -m pip install pillow-heif') from error
    for category in CATEGORIES:
        folder = root/'photos'/category
        folder.mkdir(parents=True, exist_ok=True)
        titles = read_titles(folder/'titles.txt')
        photos = sorted((p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in EXTENSIONS), key=natural_key)
        names = {p.name.casefold(): p for p in photos}
        ordered = [names[name] for name in titles if name in names]
        ordered += [p for p in photos if p not in ordered]
        output = root/'assets/photos'/category
        output.mkdir(parents=True, exist_ok=True)
        items = []
        for photo in ordered:
            digest = hashlib.sha256(b'wrapped-web-v1\0' + photo.read_bytes()).hexdigest()[:20]
            target = output/(digest+'.webp')
            if not target.exists(): width, height = prepare_photo(photo, target)
            else:
                with Image.open(target) as image: width, height = image.size
            caption = titles.get(photo.name.casefold(), {'title': '', 'location': ''})
            if not caption['title'] and not caption['location']: warnings.append(f'{category}/{photo.name}: no title or location yet; the photo will display without labels.')
            items.append({'src': target.relative_to(root).as_posix(), **caption, 'width': width, 'height': height})
        gallery['albums'][category] = items
        outputs.append((output, {Path(item['src']).name for item in items}))
        for name in titles:
            if name not in names: warnings.append(f'{category}/titles.txt: no matching photo for {name}')
    target = root/'assets/gallery.json'
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_suffix('.tmp')
    temporary.write_text(json.dumps(gallery, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    temporary.replace(target)
    # Prune only this tool's hash-named output files inside the generated folder.
    for output, keep in outputs:
        for old in output.glob('*.webp'):
            if re.fullmatch(r'[0-9a-f]{20}\.webp', old.name) and old.name not in keep:
                resolved = old.resolve()
                if resolved.parent != output.resolve(): raise RuntimeError('Unexpected generated photo path')
                resolved.unlink()
    return gallery, warnings

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    gallery, warnings = build()
    for category, photos in gallery['albums'].items(): print(f'{category}: {len(photos)} photos')
    for warning in warnings: print('Note:', warning)
    print('Updated assets/gallery.json. Original photos were left untouched.')
