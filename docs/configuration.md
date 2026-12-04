# Configuration and environment variables

The following reference is copied from the shipped CLI help. It describes variable names, not your current environment values. Run `sh scripts/start.sh --help` to confirm the reference for your installed release.

```text

Environment variables (set before starting the server)

RelionDeLuxe overrides:
  RELIONDELUXE_RELION     Absolute RELION installation root (containing bin/).
                         After SBGrid setup, prepends its bin directory to PATH
                         for the server, native bridge and launched jobs. Example:
                         /programs/x86_64-linux/relion/5.1.1_cu12.2
                         Includes relion_python_*; missing programs still fall
                         back to the remaining PATH. Does not fix that install's
                         Python dependencies or alter absolute job paths.
                         Explicit per-tool overrides still take precedence.
  RELIONDELUXE_NODE       Node executable used by scripts/start.sh (absolute path).
                         Otherwise npm_node_execpath, then node on PATH is used.
  RELION_DELUXE_BRIDGE    Native adapter executable; --bridge takes precedence.
                         Otherwise searches PATH, then build/relion_deluxe_bridge.
  RELIONDELUXE_CLASS_RANKER  Absolute working relion_class_ranker executable.
                         Overrides PATH/SBGrid for direct and scheduled jobs.
  RELIONDELUXE_TOPAZ      Working relion_python_topaz executable for browser-picker
                         denoising; use a version-specific path with SBGrid.
                         Auto-picking's executable field remains a job setting.
  RELIONDELUXE_MPIRUN     Absolute MPI launcher path, mapped to RELION_MPIRUN.
                         With SBGrid detected, startup selects mpirun.relion from
                         PATH and replaces this value automatically.
  --cluster discovers mpirun.relion/mpirun/mpiexec and relion_python_topaz in
  PATH when overrides are absent. Existing RELION_MPIRUN is preserved.
  Missing tools produce guidance rather than blocking startup; Topaz is optional.
  Explicit overrides must be valid. Generic SBGrid dispatchers are not selected.
  Detection checks executable availability, not MPI binary compatibility.

Executable discovery, desktop and hardware:
  PATH                   Searches RELION, MPI, queue commands, whiptail, browser
                         launchers and other external programs.
  SHELL                  Chooses bash/zsh or csh/tcsh when auto-loading SBGrid.
  SB_BASE, SBGRID         Help identify SBGrid; SB_BASE also identifies its root
                         for the tomography denoising restriction.
  CUDA_VISIBLE_DEVICES   Restricts visible GPUs and influences local GPU counting.
  DISPLAY, WAYLAND_DISPLAY
                         Identify a local graphical session; DISPLAY also affects
                         native viewers through their inherited environment.
  SSH_CONNECTION, SSH_CLIENT, SSH_TTY, CI
                         Any nonempty value prevents automatic browser opening.
  TERM                   TERM=dumb disables whiptail dialogs (text prompts remain).
  TMPDIR, TMP, TEMP       Node temporary-directory selection, in that order;
                         also affects startup warning-details temporary files.
  NODE_OPTIONS           Standard Node runtime options (handled by Node itself).
  npm_node_execpath      Runtime supplied by npm; normally do not set manually.

Inherited RELION defaults (depend on the linked RELION version):
  RELION_MPIRUN          Native MPI command, unless overridden as described above.
  RELION_QSUB_NRMPI, RELION_QSUB_NRTHREADS
                         Initial MPI process and thread counts.
  RELION_MPI_MAX, RELION_THREAD_MAX
                         Native slider limits, not allocated resource counts.
  RELION_ERROR_LOCAL_MPI Native limit/check for large local MPI launches.
  RELION_QUEUE_USE, RELION_QUEUE_NAME
                         Native queue submission defaults.
  RELION_QSUB_COMMAND, RELION_QSUB_TEMPLATE
                         Queue command and submission-script defaults.
  RELION_MINIMUM_DEDICATED
                         Native minimum dedicated cores default.
  RELION_QSUB_EXTRA_COUNT, RELION_QSUB_EXTRA<N>,
  RELION_QSUB_EXTRA<N>_DEFAULT, RELION_QSUB_EXTRA<N>_HELP
                         Additional queue fields (N starts at 1).
  RELION_SCRATCH_DIR     Native scratch-directory default.
  RELION_MOTIONCOR2_EXECUTABLE, RELION_CTFFIND_EXECUTABLE,
  RELION_RESMAP_EXECUTABLE, RELION_BATCHTOMO_EXECUTABLE,
  RELION_ARETOMO_EXECUTABLE
                         Native external-program defaults.
  Project/workstation defaults, job settings and RelionDeLuxe mode rules can
  supersede native defaults. Environment changes do not rewrite saved jobs.
  RELIONDELUXE_MODE is internal: the server sets it from --tomo; do not use it
  instead of --tomo.

Conda / modern cryoCARE setup (build_bridge.py --replace_cryocare):
  CONDA_EXECUTABLE, CONDA_EXE, CONDA_INSTALL
                         Conda lookup: --conda-executable, CONDA_EXECUTABLE,
                         CONDA_EXE, CONDA_INSTALL/bin/conda, then conda on PATH.
  LD_LIBRARY_PATH, TF_CUDA_CLANG, TF_XLA_FLAGS, XLA_FLAGS
                         Modified by the installed modern-cryoCARE activation
                         hooks and restored on deactivation. Their private
                         RELIONDELUXE_SAVED_* variables are not user settings.

Child programs inherit the server environment. Variables such as PYTHONPATH,
CONDA_PREFIX, LD_LIBRARY_PATH, OMP_NUM_THREADS and scheduler/MPI variables may
also affect those external programs; their supported variables depend on the
installed software. This list is not an exhaustive external-software reference.
No current environment values or credentials are printed by --help.

Examples:
  bash: export RELIONDELUXE_TOPAZ=/path/to/relion/bin/relion_python_topaz
  tcsh: setenv RELIONDELUXE_TOPAZ /path/to/relion/bin/relion_python_topaz
  npm start -- --help
  sh scripts/start.sh --help

```

## Choosing an installation

Load SBGrid, Conda or your site modules before launching. `RELIONDELUXE_RELION` selects an installation root containing `bin/`; it is not a path to a single executable. Per-tool overrides take precedence. Absolute paths already stored in jobs are not rewritten. Child processes inherit the server environment, so changing your shell after startup requires restarting the server to affect new processes.

The GUI stores project computing defaults independently of shell defaults. Review existing drafts and jobs after changes. Topaz browser-picker overrides do not replace the Auto-picking job executable field. MPI availability does not prove compatibility with the installed RELION build.

With detected SBGrid RELION, STA Denoise tomograms is disabled. A local RELION installation and a working tomography Python environment are required for that workflow.

For STA IMOD alignment, set `IMOD_DIR` before starting the server or, when it is absent, set **IMOD_DIR** in Workstation or Cluster defaults. The saved project value is passed to native jobs and defaults to `/programs/x86_64-linux/imod/5.2.17b/IMOD`. The **batchruntomo** executable defaults to `/programs/x86_64-linux/imod/5.2.17b/imod_5.2.17/bin/batchruntomo`; adjust both paths for your site's installation. An existing `IMOD_DIR` environment variable takes precedence and hides the project field.

### External data read root

Set **Read root** in Workstation defaults or Cluster defaults to an absolute, accessible directory containing external input files or symlink targets, then save. The server applies this root immediately and persists it for subsequent starts. The command-line `--read-root` paths remain available; clearing the saved field removes only the saved path.
