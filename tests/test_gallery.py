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
        self.folder = self.root/'photos/january'
        self.folder.mkdir(parents=True)

    def test_caption_order_unicode_and_relative_urls(self):
        for name in ['photo2.jpg', 'photo10.jpg']:
            Image.new('RGB', (80, 120), 'red').save(self.folder/name)
        (self.folder/'titles.txt').write_text('PHOTO10.JPG | Dinner — just us ♥ | Boston, MA\nphoto2.jpg | A second memory\n', encoding='utf-8-sig')
        data, warnings = gallery.build(self.root)
        self.assertEqual(warnings, [])
        self.assertEqual([p['title'] for p in data['albums']['january']], ['Dinner — just us ♥', 'A second memory'])
        self.assertEqual([p['location'] for p in data['albums']['january']], ['Boston, MA', ''])
        self.assertTrue(all(p['src'].startswith('assets/photos/january/') for p in data['albums']['january']))

    def test_orientation_resize_metadata_and_original_preservation(self):
        source = self.folder/'portrait.jpg'
        exif = Image.Exif(); exif[274] = 6; exif[270] = 'Private original metadata'
        Image.new('RGB', (2400, 1200), 'blue').save(source, exif=exif)
        original = source.read_bytes()
        data, _ = gallery.build(self.root)
        photo = data['albums']['january'][0]
        self.assertLess(photo['width'], photo['height'])
        self.assertLessEqual(max(photo['width'], photo['height']), 1800)
        with Image.open(self.root/photo['src']) as image: self.assertFalse(image.getexif())
        self.assertEqual(source.read_bytes(), original)

    def test_removed_photo_is_pruned_from_generated_output(self):
        source = self.folder/'photo.jpg'; Image.new('RGB', (80, 80), 'green').save(source)
        data, _ = gallery.build(self.root); output = self.root/data['albums']['january'][0]['src']
        source.unlink(); newer, _ = gallery.build(self.root)
        self.assertEqual(newer['albums']['january'], [])
        self.assertFalse(output.exists())

    def test_bad_caption_does_not_replace_previous_gallery(self):
        gallery.build(self.root); before = (self.root/'assets/gallery.json').read_bytes()
        (self.folder/'titles.txt').write_text('bad caption format\n', encoding='utf-8')
        with self.assertRaises(ValueError): gallery.build(self.root)
        self.assertEqual((self.root/'assets/gallery.json').read_bytes(), before)

    def test_all_months_and_willow_with_location_only_caption(self):
        Image.new('RGB', (80, 100), 'pink').save(self.folder/'photo.jpg')
        (self.folder/'titles.txt').write_text('photo.jpg | | Paris, France\n', encoding='utf-8')
        data, warnings = gallery.build(self.root)
        self.assertEqual(len(data['albums']), 13)
        self.assertIn('december', data['albums'])
        self.assertIn('willow', data['albums'])
        self.assertNotIn('meals', data['albums'])
        self.assertEqual(data['albums']['january'][0]['title'], '')
        self.assertEqual(data['albums']['january'][0]['location'], 'Paris, France')
        self.assertEqual(warnings, [])

if __name__ == '__main__': unittest.main()
