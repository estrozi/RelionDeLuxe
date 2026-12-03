# Installation

## Requirements

| Component | When needed |
|---|---|
| Linux workstation or server | Supported native bridge build and scientific execution environment |
| Node.js 18.19.1+ | Web server; Ubuntu 24.04’s `nodejs` package is supported; no nvm required |
| Modern browser | GUI; WebGL-capable browser/GPU for 3D viewing |
| Python 3, g++, Git | Building the lightweight native adapter; Git also retrieves source |
| Installed RELION 5.0.1 or 5.1.1 | Real processing; source used for the adapter must match the installed release family |
| RELION source checkout | Adapter compilation, separate from installed RELION binaries |
| MPI and CUDA/GPU environment | Only as required by the selected RELION calculation and installation |
| Job-specific scientific tools | CTFFIND, MotionCor2, Topaz, AreTomo, IMOD, ResMap, ModelAngelo, DynaMight or cryoCARE as required by the chosen job |

The Node application has no npm dependencies. The adapter compiles metadata/pipeline code; it does not build RELION reconstruction engines and does not require FLTK, CUDA or FFTW for that adapter build. Scientific executables retain their own requirements. Demo mode needs only Node and a browser.

## Ubuntu packages

On Ubuntu 24.04, use the distribution packages:

```sh
sudo apt update
sudo apt install nodejs npm python3 g++ git
```

No Node version manager or third-party Node repository is needed. Keep the distribution packages updated. Runtime compatibility is distinct from security maintenance: Node 18 is upstream end-of-life, so distribution security updates and your institution's package policy remain important.

## Install and build

Download a source ZIP or clone this repository, then enter its root directory. Activate the shell environment you normally use for RELION. Check `node --version`, `python3 --version`, `g++ --version`, and `relion_refine --version`.

For an existing official source checkout:

```sh
python3 scripts/build_bridge.py /path/to/relion-source --output build
```

For a missing source directory, the builder can propose a matching release and ask before cloning:

```sh
python3 scripts/build_bridge.py relion-source --relion-version 5.1.1 --output build
```

Use `5.0.1` for a 5.0 installation. Existing source directories are never switched automatically. Official tags 5.0.1 and 5.1.1 are recognized. An official source archive without Git metadata needs `--allow-other-revision`; verify its release yourself.

## Start

```sh
sh scripts/start.sh --project /absolute/path/to/project
sh scripts/start.sh --project /absolute/path/to/sta-project --tomo
sh scripts/start.sh --project /absolute/path/to/project --readonly
```

The project directory must exist. Use the startup initialization dialog for a new project. Bridge lookup is `--bridge`, `RELION_DELUXE_BRIDGE`, PATH, then the application's `build/relion_deluxe_bridge`. Open the printed token URL. The default address is 127.0.0.1:4310. `--port`, `--no-browser`, `--debug`, and `--read-root /external/data` are available; run `sh scripts/start.sh --help` for the exact current options.

For a remote server, keep loopback binding and use an SSH tunnel, for example `ssh -L 4310:127.0.0.1:4310 user@server`, then open the token URL locally. `--host 0.0.0.0` exposes the server on network interfaces; this is a job-control service, not a public website. Do not publish token URLs.

## SBGrid and other installations

With bash, activate your site environment, commonly `source /programs/sbgrid.shrc`; tcsh commonly uses `/programs/sbgrid.cshrc`. You can allow an external collection with either `--read-root /absolute/path` or `--read-root=/absolute/path`; the first such root becomes the default Screening collection path. Startup also attempts SBGrid loading when appropriate. See [configuration](configuration.md) for executable overrides and the SBGrid tomography-denoising restriction.

If npm or the default Node wrapper fails, select a working Node explicitly and use the direct launcher:

```sh
export RELIONDELUXE_NODE=/absolute/path/to/node
sh scripts/start.sh --project /absolute/path/to/project
```

## Optional Fidder for STA

The STA **Fidder** job erases gold fiducials after Motion correction. Install [teamtomo/fidder](https://github.com/teamtomo/fidder) in an environment visible to the RelionDeLuxe server. For an existing RELION Conda installation, you can add `fidder` to the pip dependencies in RELION's `relion/environment.yml` and recreate/update that environment using your installation's normal setup procedure. Alternatively, activate that environment and run `pip install fidder` there. Verify that `fidder` (or `python.fidder`) exits successfully when invoked without arguments.

If the server does not have the command on PATH, RelionDeLuxe tries `conda run` in `relion-5.1` for Fidder only. Set `RELIONDELUXE_FIDDER_CONDA_ENV` to a different environment name, or `RELIONDELUXE_FIDDER` to an executable path. The probe must exit with status 0 before the job is enabled; restart the server after installing it. Fidder downloads its model weights on first use, so ensure the cache has been populated before running on a network-restricted compute node. The image outputs are written under an External job, and the original motion-corrected data is left untouched.

## Optional modern cryoCARE setup

For a compatible local RELION Python installation, the builder supports `--replace_cryocare`, `--conda-executable /path/to/conda`, and `--relion-conda-env relion-5.1`. This installs an environment, wrappers and activation hooks; it is not needed for ordinary SPA use. Review `scripts/setup_cryocare.py` before changing a shared scientific environment. Denoise tomograms is disabled when the application detects SBGrid RELION.

## Upgrading and troubleshooting

Stop the web server, replace application source, rebuild the bridge when required or when changing RELION versions, restart, then reload the browser. Keep your project separate from the application source. Existing project `next-job` folders are preserved and must be updated deliberately.

Use `sh scripts/start.sh --help` and `node scripts/diagnose-environment.mjs` for environment diagnostics. Missing scientific executables need the appropriate installation/environment, not npm install. Version mismatch errors require matching the bridge source and runtime RELION. Read job stderr for processing failures. Keep one active writer per project; do not remove RELION locks without investigating their owner.

## Run the distribution tests

From the repository root, use the same Node executable that starts the application:

```sh
node --version
npm test
RELION_DELUXE_BRIDGE="$PWD/build/relion_deluxe_bridge" npm test
```

The first run checks JavaScript and demo workflows, skipping native tests. The second enables native pipeline/metadata integration tests using your compiled bridge. Use a bridge built from the supported RELION 5.0.1 or 5.1.1 sources. Tests read schemas from that bridge rather than expecting identical defaults across releases and installations.

All bridge tests use `RELION_DELUXE_BRIDGE`. The former `RELIONDELUXE_TEST_BRIDGE` and `TEST_RELION_BRIDGE` variables remain compatibility aliases, but only one variable is necessary. Tests create temporary projects; native workflow tests use instrumented executables where they exercise launches, so they do not validate reconstruction quality or GPU calculations.

Two rescheduling tests additionally need the historical example pipeline selected by `RELION_RESCHEDULE_FIXTURE`; they remain explicitly skipped without it. The test copies that fixture into a temporary directory before operating on it. Do not confuse skipped tests with passing tests.

CI runs the full suite on Ubuntu 24.04's `/usr/bin/node` with bridges built against both supported RELION releases, and JavaScript/demo tests on Node 22 and 24. Native HTTP tests explicitly accept startup warnings about unavailable scientific engines because they test isolated fixtures, not a production processing installation.
