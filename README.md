# கமலாலயம் என்னும் சாயீ காவியம் — test site

Working (test) copy of the website for **கமலாலயம் என்னும் சாயீ காவியம்** by ச. சுடலைமுத்து (சிவபாதசேகரன்).
Every push to `main` rebuilds the site automatically (GitHub Actions → GitHub Pages).

- **Live site:** https://aishugithub.github.io/Kamalaalayam_test/
- **Audio timing tool:** https://aishugithub.github.io/Kamalaalayam_test/tools/tap.html
- **தெளிவுரை status (what is written, highlighted, approved):** [STATUS.md](STATUS.md)
- **How to record:** [RECORDING.md](RECORDING.md)

All 2041 verses are on the site. Every தெளிவுரை is still a draft (marked “வரைவுத் தெளிவுரை” in the app) until it is
approved in the review sheets.

## Folders

| Folder | What is in it |
|---|---|
| `site/` | The website itself (this is what GitHub Pages serves) |
| `site/content/` | The text: one file per மலர் (generated; fix text through the review sheets, not here, until launch) |
| `site/audio/` | **Recordings go here**, with their timing files (`malar02.m4a` + `malar02.json`) |
| `review/` | The தெளிவுரை approval sheets, one Excel file per தொகுதி |

## Approving the தெளிவுரை

1. Download a sheet from `review/` (e.g. `telivurai_review_thoguthi1.xlsx`).
2. In column **ஒப்புதல்** choose **ஆம்** (approved) or **அப்பாவிடம் கேட்க** (ask the author). To change a தெளிவுரை, write
   the change in **திருத்தம்**; Claude makes it and then marks that verse approved. Yellow rows are the ones Claude was not
   sure of; the reason is in **ஐயம்**. Blank rows are simply “not reviewed yet”.
3. Upload it back to `review/` with the **same file name** (Add file → Upload files → Commit), and tell Claude.
4. Claude imports it, applies the corrections, updates [STATUS.md](STATUS.md) and the site, and puts fresh sheets back in `review/`.

## Recordings

See [RECORDING.md](RECORDING.md). In short: record one மலர், make its timing file with the tap tool, upload both to
`site/audio/`. The site converts the recording to a small mp3 by itself.
