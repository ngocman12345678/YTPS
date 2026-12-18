"""Synthetic log checks. The real benchmark is run separately in the native app."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'bench'))
from retained_report import analyze, report, HOSTS


def fixture(windows=False):
    processes = {'1 FeatherTube': 30_000_000}
    if windows:
        processes['2 msedgewebview2'] = 70_000_000
    else:
        processes.update({'2 com.apple.WebKit.GPU': 10_000_000,
                          '3 com.apple.WebKit.WebContent.EnhancedSecurity': 50_000_000,
                          '4 com.apple.WebKit.Networking': 10_000_000})

    def row(s, *events):
        return dict(s=s, events=list(events), processes=processes.copy(), mb=100.0)

    def sample(i):
        return dict(index=i, data=[9000, i+100, 1, int(i % 3 == 0), 0], ticket=i+1, host=HOSTS[i%3])

    rows = [row(0, dict(label='config', short=False, attached=False))]
    for i in range(15):
        rows.append(row(i+1, dict(label='setup', **sample(i)), dict(finished=i+1)))
    rows.append(row(16, dict(label='begin', stamp=16000, n=15)))
    for step in range(30):
        rows.append(row(18+step*20, dict(label='visit', n=15, step=step, **sample(step%15))))
    rows.extend([row(616, dict(label='end', stamp=616000, ms=600000, n=15)),
                 row(621, dict(label='pass'))])
    return rows


class RetainedTest(unittest.TestCase):
    def test_timed_window_and_roles(self):
        for windows in (False,True):
            rows = fixture(windows)
            rows[0]['mb'] = rows[-2]['mb'] = 999
            result, samples = analyze(rows)
            self.assertEqual(len(samples),31)
            self.assertEqual(result['verified'],30)
            self.assertEqual(result['extra_loads'],0)
            self.assertEqual(result['memory_mb']['peak'],100)
            self.assertEqual(len(result['memory_mb']['minutes']),10)
            self.assertEqual(result['platform'],'Windows' if windows else 'macOS')
            self.assertIn('WebView2' if windows else 'Web Content',result['memory_mb']['roles'])
            self.assertIn('30/30', report(result,samples))

    def test_reload_detected_even_when_tab_ticket_unchanged(self):
        rows=fixture()
        rows[17]['events'][0]['data'][1]+=1
        rows[17]['events'].append({'finished':1})
        rows[18]['events'][0]['data'][0]+=8  # Clock rounding is not a reload.
        result,_=analyze(rows)
        self.assertEqual(result['problems'],[[0,'document']])
        self.assertEqual(result['extra_loads'],1)

    def test_missing_sample_and_no_document_response(self):
        rows=fixture()
        rows[18]['events'][0]['data']=None
        rows[19]['processes'].pop('4 com.apple.WebKit.Networking')
        result,_=analyze(rows)
        self.assertEqual(result['problems'],[[1,'unverified']])
        self.assertEqual(result['memory_mb']['missing'],1)
        self.assertEqual(result['memory_mb']['mean'],100)

    def test_incomplete_runs_rejected(self):
        rows=fixture()
        with self.assertRaises(ValueError):
            analyze(rows[:-1])
        rows[-2]['events'][0]['ms']=599999
        with self.assertRaises(ValueError):
            analyze(rows)
        rows=fixture()
        rows[19]['events'][0]['n']=14
        with self.assertRaises(ValueError):
            analyze(rows)


if __name__ == '__main__':
    unittest.main()
