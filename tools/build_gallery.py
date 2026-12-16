"""Build monthly photo slideshows with captions from captions.csv."""
import argparse
import csv
import hashlib
import io
import json
import re
from pathlib import Path
from PIL import Image, ImageOps, ImageCms

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = ('january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'willow')
EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.avif'}

def read_captions(path):
    captions = {}
    if not path.exists(): return captions
    with path.open(encoding='utf-8-sig', newline='') as source:
        reader = csv.DictReader(source, strict=True)
        headers = [name.strip().casefold() for name in (reader.fieldnames or [])]
        if not {'filename', 'caption'}.issubset(headers) or len(headers) != len(set(headers)):
            raise ValueError(f'{path}: include filename and caption columns; location is optional.')
        reader.fieldnames = headers
        for row in reader:
            if None in row: raise ValueError(f'{path}: line {reader.line_num}: quote captions that contain commas.')
            if not any(str(value or '').strip() for value in row.values()): continue
            name = (row.get('filename') or '').strip().replace('\\', '/').casefold()
            parts = name.split('/')
            if not name or len(parts) > 2 or any(part in ('', '.', '..') for part in parts) or (len(parts) == 2 and parts[0] not in CATEGORIES):
                raise ValueError(f'{path}: line {reader.line_num}: use a filename such as jan1 or january/jan1.jpg.')
            if name in captions: raise ValueError(f'{path}: duplicate filename on line {reader.line_num}: {name}')
            captions[name] = {'title': (row.get('caption') or '').strip(), 'location': (row.get('location') or '').strip()}
    return captions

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
    captions = read_captions(root/'captions.csv')
    photo_lists, lookup, matched = {}, {}, {}
    for category in CATEGORIES:
        photos = sorted((p for p in (root/'photos'/category).glob('*') if p.is_file() and p.suffix.lower() in EXTENSIONS), key=natural_key)
        photo_lists[category] = photos
        for photo in photos:
            photo_key = (category, photo.name.casefold())
            for alias in {photo.name.casefold(), photo.stem.casefold(), f'{category}/{photo.name.casefold()}', f'{category}/{photo.stem.casefold()}'}:
                lookup.setdefault(alias, []).append(photo_key)
    for name, caption in captions.items():
        candidates = lookup.get(name, [])
        if not candidates: warnings.append(f'captions.csv: no matching photo for {name}'); continue
        if len(candidates) > 1: raise ValueError(f'captions.csv: {name} matches multiple photos; include its month folder or file extension.')
        key = candidates[0]
        if key in matched: raise ValueError(f'captions.csv: multiple rows match {key[0]}/{key[1]}.')
        matched[key] = caption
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
        output = root/'assets/photos'/category
        output.mkdir(parents=True, exist_ok=True)
        items = []
        for photo in photo_lists[category]:
            digest = hashlib.sha256(b'wrapped-web-v1\0' + photo.read_bytes()).hexdigest()[:20]
            target = output/(digest+'.webp')
            if not target.exists(): width, height = prepare_photo(photo, target)
            else:
                with Image.open(target) as image: width, height = image.size
            caption = matched.get((category, photo.name.casefold()), {'title': '', 'location': ''})
            if not caption['title'] and not caption['location']: warnings.append(f'{category}/{photo.name}: no title or location yet; the photo will display without labels.')
            items.append({'src': target.relative_to(root).as_posix(), **caption, 'width': width, 'height': height})
        gallery['albums'][category] = items
        outputs.append((output, {Path(item['src']).name for item in items}))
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
