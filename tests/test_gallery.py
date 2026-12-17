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

    def csv(self, text):
        (self.root/'captions.csv').write_text(text, encoding='utf-8-sig')

    def test_csv_matches_stems_extensions_unicode_and_numeric_order(self):
        for name, color in [('jan1.jpg', 'red'), ('jan2.jpg', 'blue'), ('jan10.jpg', 'green')]:
            Image.new('RGB', (80, 120), color).save(self.folder/name)
        self.csv('Filename,Caption,Location\nJAN10.JPG,"Ten, with a comma","Boston, MA"\njan2,Two,\njan1,One — café,\n')
        data, warnings = gallery.build(self.root)
        self.assertEqual(warnings, [])
        photos = data['albums']['january']
        self.assertEqual([p['title'] for p in photos], ['One — café', 'Two', 'Ten, with a comma'])
        self.assertEqual([p['location'] for p in photos], ['', '', 'Boston, MA'])
        self.assertTrue(all(p['src'].startswith('assets/photos/january/') for p in photos))

    def test_orientation_resize_metadata_and_original_preservation(self):
        source = self.folder/'jan1.jpg'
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
        source = self.folder/'jan1.jpg'; Image.new('RGB', (80, 80), 'green').save(source)
        data, _ = gallery.build(self.root); output = self.root/data['albums']['january'][0]['src']
        source.unlink(); newer, _ = gallery.build(self.root)
        self.assertEqual(newer['albums']['january'], [])
        self.assertFalse(output.exists())

    def test_bad_csv_does_not_replace_previous_gallery(self):
        gallery.build(self.root); before = (self.root/'assets/gallery.json').read_bytes()
        for invalid in ['photo,title\njan1,Text\n', 'filename,caption\njan1,Unquoted,comma\n', 'filename,caption\njan1,One\nJAN1,Two\n', 'filename,caption\njan1,"Unclosed quote\n']:
            with self.subTest(invalid=invalid):
                self.csv(invalid)
                with self.assertRaises((ValueError, gallery.csv.Error)): gallery.build(self.root)
                self.assertEqual((self.root/'assets/gallery.json').read_bytes(), before)

    def test_all_months_and_willow_with_optional_location(self):
        Image.new('RGB', (80, 100), 'pink').save(self.folder/'jan1.jpg')
        self.csv('filename,caption,location\njan1,,"Paris, France"\n')
        data, warnings = gallery.build(self.root)
        self.assertEqual(len(data['albums']), 13)
        self.assertIn('december', data['albums'])
        self.assertIn('willow', data['albums'])
        self.assertEqual(data['albums']['january'][0]['title'], '')
        self.assertEqual(data['albums']['january'][0]['location'], 'Paris, France')
        self.assertEqual(warnings, [])

    def test_ambiguous_names_require_month_folder(self):
        Image.new('RGB', (80, 100), 'pink').save(self.folder/'image.jpg')
        feb = self.root/'photos/february'; feb.mkdir()
        Image.new('RGB', (80, 100), 'blue').save(feb/'image.jpg')
        self.csv('filename,caption\nimage,Ambiguous\n')
        with self.assertRaisesRegex(ValueError, 'matches multiple photos'): gallery.build(self.root)
        self.csv('filename,caption\njanuary/image,January caption\nfebruary/image.jpg,February caption\n')
        data, warnings = gallery.build(self.root)
        self.assertEqual(warnings, [])
        self.assertEqual(data['albums']['january'][0]['title'], 'January caption')
        self.assertEqual(data['albums']['february'][0]['title'], 'February caption')

    def test_missing_photo_warns_and_duplicate_match_fails(self):
        Image.new('RGB', (80, 100), 'pink').save(self.folder/'jan1.jpg')
        self.csv('filename,caption\njan1,Present\njan2,Missing\n')
        _, warnings = gallery.build(self.root)
        self.assertEqual(warnings, ['captions.csv: no matching photo for jan2'])
        self.csv('filename,caption\njan1,One\njan1.jpg,Two\n')
        with self.assertRaisesRegex(ValueError, 'multiple rows match'): gallery.build(self.root)

    def test_monthly_song_export_and_cleanup_preserve_original(self):
        source = self.folder/'jan_song.mp3'; source.write_bytes(b'test soundtrack')
        data, _ = gallery.build(self.root)
        target = self.root/data['music']['january']
        self.assertEqual(target.read_bytes(), source.read_bytes())
        self.assertTrue(data['music']['january'].startswith('assets/audio/january/'))
        self.assertIsNone(data['music']['february'])
        source.unlink(); newer, _ = gallery.build(self.root)
        self.assertIsNone(newer['music']['january'])
        self.assertFalse(target.exists())

    def test_stats_csv_preserves_values_and_unset_fields(self):
        (self.root/'stats.csv').write_text('stat,value\nstates_traveled,"MA, ME, NY"\nlongest_bike_ride,48 miles\n', encoding='utf-8-sig')
        data, _ = gallery.build(self.root)
        self.assertEqual([stat['value'] for stat in data['stats']], ['MA, ME, NY', '48 miles', '', '', '', '', '', ''])
        self.assertEqual(data['stats'][3]['label'], 'Furthest destination')

    def test_conflicting_songs_or_invalid_stats_preserve_gallery(self):
        gallery.build(self.root); before = (self.root/'assets/gallery.json').read_bytes()
        (self.folder/'jan_song.mp3').write_bytes(b'first')
        (self.folder/'january_song.m4a').write_bytes(b'second')
        with self.assertRaisesRegex(ValueError, 'one monthly soundtrack'): gallery.build(self.root)
        self.assertEqual((self.root/'assets/gallery.json').read_bytes(), before)
        (self.folder/'january_song.m4a').unlink()
        (self.root/'stats.csv').write_text('stat,value\nunknown,10\n', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'invalid or duplicate stat'): gallery.build(self.root)
        self.assertEqual((self.root/'assets/gallery.json').read_bytes(), before)

if __name__ == '__main__': unittest.main()
