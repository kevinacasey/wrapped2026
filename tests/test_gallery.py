import importlib.util
import tempfile
import unittest
from pathlib import Path
from PIL import Image

spec = importlib.util.spec_from_file_location('gallery', Path(__file__).resolve().parents[1]/'tools/build_gallery.py')
gallery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gallery)

class GalleryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.folder = self.root/'photos/meals'
        self.folder.mkdir(parents=True)

    def test_caption_order_unicode_and_relative_urls(self):
        for name in ['photo2.jpg', 'photo10.jpg']:
            Image.new('RGB', (80, 120), 'red').save(self.folder/name)
        (self.folder/'titles.txt').write_text('PHOTO10.JPG | Dinner — just us ♥\nphoto2.jpg | A second memory\n', encoding='utf-8-sig')
        data, warnings = gallery.build(self.root)
        self.assertEqual(warnings, [])
        self.assertEqual([p['title'] for p in data['chapters']['meals']], ['Dinner — just us ♥', 'A second memory'])
        self.assertTrue(all(p['src'].startswith('assets/photos/meals/') for p in data['chapters']['meals']))

    def test_orientation_resize_metadata_and_original_preservation(self):
        source = self.folder/'portrait.jpg'
        exif = Image.Exif(); exif[274] = 6; exif[270] = 'Private original metadata'
        Image.new('RGB', (2400, 1200), 'blue').save(source, exif=exif)
        original = source.read_bytes()
        data, _ = gallery.build(self.root)
        photo = data['chapters']['meals'][0]
        self.assertLess(photo['width'], photo['height'])
        self.assertLessEqual(max(photo['width'], photo['height']), 1800)
        with Image.open(self.root/photo['src']) as image: self.assertFalse(image.getexif())
        self.assertEqual(source.read_bytes(), original)

    def test_removed_photo_is_pruned_from_generated_output(self):
        source = self.folder/'photo.jpg'; Image.new('RGB', (80, 80), 'green').save(source)
        data, _ = gallery.build(self.root); output = self.root/data['chapters']['meals'][0]['src']
        source.unlink(); newer, _ = gallery.build(self.root)
        self.assertEqual(newer['chapters']['meals'], [])
        self.assertFalse(output.exists())

    def test_bad_caption_does_not_replace_previous_gallery(self):
        gallery.build(self.root); before = (self.root/'assets/gallery.json').read_bytes()
        (self.folder/'titles.txt').write_text('bad caption format\n', encoding='utf-8')
        with self.assertRaises(ValueError): gallery.build(self.root)
        self.assertEqual((self.root/'assets/gallery.json').read_bytes(), before)

if __name__ == '__main__': unittest.main()
