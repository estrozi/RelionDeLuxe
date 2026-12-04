# Using RelionDeLuxe

RelionDeLuxe is a browser interface for RELION single-particle analysis (SPA) and subtomogram averaging (STA). It prepares native RELION jobs and lets you follow the pipeline, inspect outputs and use interactive previews. The installed scientific programs still perform the calculations.

This guide follows a typical project from setup to inspection. Screenshots show representative jobs and settings; the controls available in your project depend on its mode, RELION installation and existing outputs. For setup instructions, see [Installation](installation.md).

## 1. Start a project and set computing defaults

Start the server with `--project /absolute/path/to/project`; add `--tomo` for STA. Open the token-bearing URL printed by the server, then initialize a new project if prompted. You can try the interface without processing data using `sh scripts/start.sh --demo`.

Choose **Workstation** or **Cluster** defaults for the computing resources and executables used by new jobs. Review the detected CPU/GPU values and executable paths before saving. The dialog tests whether configured executables can be launched; a passing check does not guarantee scientific or MPI compatibility. Job-specific Running settings can still be changed before submission; workstation and cluster defaults are separate. An external **Read root** can be saved here and takes effect without restarting the server.

![SPA workstation defaults dialog showing GPU, CPU and executable settings](../imgs/Workstation_defaults_SPA.png)

![SPA cluster defaults dialog showing queue and computing settings](../imgs/Cluster_defaults_SPA.png)

<details>
<summary>STA defaults examples</summary>

![STA workstation defaults](../imgs/Workstation_defaults_STA.png)

![STA cluster defaults](../imgs/Cluster_defaults_STA.png)

</details>

For SBGrid, executable overrides and cluster setup, see [Configuration](configuration.md) and [Cluster execution](cluster.md).

### Screen a collection before Import (SPA)

**Screening** uses the JPEG previews generated during collection to help decide which full-size movies or micrographs to bring into the project. Point it at the collection directory (including an external one allowed by **Read root**), run the job, and inspect its browser gallery. The selected full-size files are copied only when you save the selection; the source collection is left alone. Large collections can be screened in batches.

**Analyze preview powers** measures the mean squared luminance of a 64 × 64 sample from each JPEG. Red borders mark previews below the mean minus the red standard-deviation factor; magenta borders mark previews above the mean plus the magenta factor. These are visual indicators, not automatic changes to your selection. Change either factor, sort by preview power, and inspect the thumbnails. **Deselect reds**, **Deselect magentas**, and **Deselect reds and magentas** remove only the currently marked images from the selection when you press them; you can still select or deselect any image manually. Preview power is a triage aid, not a measurement of the full-size data.

| Low-power indicators | High-power indicators |
| --- | --- |
| ![Screening gallery sorted by power with red low-power borders](../imgs/Screening_low_power.png) | ![Screening gallery sorted by power with magenta high-power borders](../imgs/Screening_high_power.png) |

When saved, Screening detects whether the selected files contain one or multiple frames and copies them into **Micrographs** or **Movies**, respectively. It can detect and prepare gain references for the later Import step. **Continue** rescans the collection and starts with the last saved selection; review any additions or removals before saving again.

## 2. Create a draft and verify its inputs

Select a job type or use a suggested next-job button. Next-job suggestions can depend on project history and outputs; for example, a ModelAngelo suggestion after Post-processing requires a resolution better than 3.5 Å. The editor offers job types according to available inputs and project history; **Show all** reveals the full list. Compatible input and output types are shown beside job types and in the pipeline; the browse list and preflight checks help reject incompatible or missing files. Fields can inherit useful defaults from earlier jobs, which you should review for the current dataset. The **Additional arguments** field offers command-option completion. Fill the fields, wait for input checks, and review the command with **Check command**. This command check does not run the calculation. Use **Run** or **Schedule** when ready.

Before submission, RelionDeLuxe can flag inputs that need confirmation. The warning below, for example, asks you to check whether a gain reference is appropriate for the selected movies. Review the underlying data and settings before proceeding.

![Input verification dialog for a Motion correction draft](../imgs/Automatic_input_verification.png)

The first Import needs an explicit pixel size; Motion correction prompts for dose. Image dimensions, gain/MTF suggestions and STA mdoc metadata can help you fill fields, but do not replace calibration. Screening can detect compatible gain references and prepare converted files for later Import; other gain and MTF hints help when configuring Import and Motion correction. If raw files live outside the project, save **Read root** in project defaults or use `--read-root /absolute/path` at startup; the latter can prefill a Screening draft. See [Installation](installation.md#start).

## 3. Preview a job before a full run

**CTF estimation** provides a local diagnostic preview with FFT box, resolution and defocus controls. **Update preview** samples another image where available. When using previously saved power spectra, the FFT box is fixed to the relevant setting. The preview is a diagnostic; inspect the actual job output after running.

![CTF estimation preview with diagnostic rings](../imgs/CTF_preview.png)

**Auto-picking** in Laplacian-of-Gaussian (LoG) mode lets you tune the preview image, diameter range and display settings, then use **Test picking**. The green circles show the test picks; blur, brightness and contrast are display controls. Review the scientific parameters before running the full job.

![LoG preview before test picking](../imgs/Autopicking_preview_without_circles.png)

![LoG preview with the test picks drawn in green](../imgs/Autopicking_preview_with_circles.png)

## 4. Follow jobs and inspect results

Each job has a workspace in the **Feed**, with inputs, outputs, parameters and inspector tabs. The pipeline row shows key information such as selected counts, image dimensions or resolution when that information is available. The **Hierarchy** shows dependencies so you can move between related jobs. Summaries and progress are available when the corresponding metadata exists; stdout and stderr help diagnose failed jobs.

![Hierarchy view showing the connected job pipeline](../imgs/jobs_hierarchy.png)

Some supported logs link directly to a browser gallery. In a class job, you can inspect class averages and use **sources** to see the micrographs containing class particles, or **members** to inspect the particles in that class.

![Clickable stdout entry leading to an image gallery](../imgs/clickable_stdout_log_opens_gallery.png)

![Gallery of class averages with sources and members links](../imgs/gallery_of_classes_with_sources_and_members.png)

Supported iterative 3D jobs show live map-slice thumbnails while they run. Convergence plots are available for 2D classification, 3D classification and 3D auto-refine. Class populations and estimated resolutions can be inspected across 3D classification iterations; auto-refine plots show resolution and changes in angles and offsets. For 3D classification and auto-refine, the inspector also tracks the maximum number of significant samples and its per-iteration z-score. A BigMaxSig warning appears when the latest z-score exceeds 150 (red above 200) so you can consider stopping the job and adjusting `--maxsig` before an out-of-memory failure. These displays help you follow a calculation, while the native outputs remain the source for scientific interpretation.

![A 3D classification workspace with live map-slice thumbnails](../imgs/live_preview_with_map_slices.png)

| 3D classification | 3D auto-refine |
| --- | --- |
| ![Class populations across iterations](../imgs/convergence_plot_class3D.png) | ![Resolution and alignment changes across iterations](../imgs/convergence_plot_refine3D.png) |

## 5. Explore images, particles and maps

The browser gallery supports selection and browsing for compatible images and classes. The picker overlays particle coordinates on micrographs; red and magenta circles can identify power outliers for review. An Auto-picking `autopick.star` output also opens in the picker in **read-only** mode: its saved circles can be viewed, but picks cannot be edited or saved there.

![Particle picker with green picks and red and magenta outlier markings](../imgs/picking_with_red_magenta_outliers.png)

Compatible 3D maps open in the built-in viewer with surface controls, angular-distribution cylinders and a movable 2D angular-distribution projection. The viewer also supports mask thresholding and binarization with a live 3D preview. Other browser tools cover tilt-image exclusion, local-resolution coloring and browser-based tomogram picking with crosses and adjustable supports, as an alternative to workstation picking tools. Some unsupported outputs still require a native viewer on the workstation.

![Built-in 3D map viewer with angular distribution and its 2D inset](../imgs/built_in_3D_viewer.png)

For the STA workflow, see [Tomography and STA](../TOMOGRAPHY.md). For picking controls and support fitting, see [Tomogram picking](tomogram-picking.md).

## 6. Continue, customize and clean up

Additional SPA workflows include automatic selection of the dominant 3D class as an External job, a 3D initial helical reference job, and mask re-scaling when a reference was resized and its mask needs to match. Review their outputs and pixel sizes before using them downstream.

A successful job can offer a suggested next job. Suggestions come from the project's `next-job` JSON definitions; you can customize them and reload the browser. The distribution contains starter definitions, copied to a project only when it has none. See [Next-job definitions](../next-job/README.md) and [Idealized pipelines](IDEALIZED-PIPELINES.md).

The GUI adapts its panels to desktop, tablet and phone widths; on narrow screens the Feed/Hierarchy stays central while the header and side panels can be revealed as space permits.

Use a job's actions menu to inspect deletion scope and restore jobs from Trash. Keep one active writer for a project; read-only mode is available for inspection. For continuation, review the native continuation settings and the new command before submitting.

RelionDeLuxe is a developing interface and does not replace validation of a scientific reconstruction. Optional viewers and calculations depend on the installed software. See the [validation status](repository-validation.md) for tested integrations and limitations.
