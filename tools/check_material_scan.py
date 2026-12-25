"""Test the exact Week 3 copy button script with a local CMake stand-in."""
from html import unescape
import os
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = unescape(re.search(r'<pre id="c3-scan">(.*?)</pre>',
                           (ROOT / 'week03.html').read_text(encoding='utf-8'), re.S)[1])


def check():
    with TemporaryDirectory(prefix='week03 test ') as temp:
        source = Path(temp) / 'week03'
        shutil.copytree(ROOT / 'code/week03', source)
        detector = source / 'src/DetectorConstruction.cc'
        original = detector.read_bytes()
        build = source / 'build'
        build.mkdir()
        # An older log and working binary must never be reused after failure.
        (build / 'G4_PLASTIC_SC_VINYLTOLUENE.log').write_text('old log')
        (build / 'cmake').write_text(r"""#!/bin/bash
set -eu
if [[ "$1" == "-S" ]]; then
  mkdir "$4"
  exit
fi
cc="$2/../src/DetectorConstruction.cc"
grep 'Lab 3.1' "$cc" >> "$2/materials"
if grep -q 'G4_PLASTIC_SC_VINYLTOLUENE' "$cc" && [[ "$FAIL" == build ]]; then exit 17; fi
cat > "$2/week03" <<'APP'
#!/bin/bash
if [[ "$FAIL" == run ]]; then exit 18; fi
echo ' step ends via muIoni in Block trk 1 edep=1000 keV stepLen=4 mm at (0,0,0) cm'
APP
chmod +x "$2/week03"
""")
        (build / 'cmake').chmod(0o755)
        for failure, code, count in [('build', 17, 1), ('run', 18, 0), ('none', 0, 6)]:
            env = dict(os.environ, PATH=str(build) + os.pathsep + os.environ['PATH'], FAIL=failure)
            result = subprocess.run(['bash', '-c', SCRIPT], cwd=build, env=env,
                                    capture_output=True, text=True)
            assert result.returncode == code, result
            assert result.stdout.count('primary steps in Block') == count, result
            assert detector.read_bytes() == original
            assert (build / 'G4_PLASTIC_SC_VINYLTOLUENE.log').read_text() == 'old log'
        assert len(list(build.glob('scan.*'))) == 3
        print('Week 3 scan passed with build failure, run failure and six successful fixture runs.')


if __name__ == '__main__':
    check()
