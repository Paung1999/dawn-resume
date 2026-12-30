# dawn brand identity

A guide for anyone writing, designing, or posting for dawn. Ready-made images are in [assets/](assets/).

![dawn](assets/link-preview-1200x630.png)

---

## 1. Who we are

**dawn is a job-search workspace that helps people build, check, and tailor their resume, then track every application.**

### The idea behind the name

Dawn is the start of a new day. A job search often begins after something ends: a layoff, a graduation, a move, a career change. dawn is the fresh start that follows. The light rises; so does your resume.

### Mission

Help every job seeker send a resume they are proud of and understand why it works.

### What makes us different

| We do | We don't |
| --- | --- |
| Explain *why* a resume scores the way it does | Hand out a mystery number |
| Use AI as a suggestion you accept or reject | Let AI invent facts you never wrote |
| Keep working without AI, with rule-based checks | Lock core features behind AI |
| Keep the exact resume version sent to each job | Leave you guessing which file you sent |

### Brand pillars

1. **Clarity.** Every score, tip, and suggestion comes with a reason a person can understand.
2. **Honesty.** Your resume stays your story. dawn checks AI output against what you wrote.
3. **Control.** You decide what goes in. Nothing changes until you accept it.
4. **Momentum.** Small, clear steps that get you from blank page to sent application.

---

## 2. Logo

The logo is in the app at [web/public/dawn-logo-transparent.png](../../web/public/dawn-logo-transparent.png).

| Part | Meaning |
| --- | --- |
| **The D mark** | A bold "D" with three speed lines: forward motion, a fast start. |
| **The gradient** | Mint to sky blue, the colors of first light. |
| **The A without a crossbar** | A rising peak with a small mint triangle: the sun coming over the horizon. |

### Versions

| Version | Use it for | File |
| --- | --- | --- |
| Full logo (mark + DAWN) | Banners, covers, headers, website | `web/public/dawn-logo-transparent.png` |
| Small copies of both logos for the web app | Loaded by the app; made by `render-web-logos.cjs` | `web/src/assets/dawn-logo-on-dark.webp`, `dawn-logo-on-light.webp` |
| Light-background logo (navy letters) | The app header in light mode, and other white or very light backgrounds | `web/public/dawn-logo-light.png` |
| D mark only | Profile pictures, app icon, small spaces, watermarks | [assets/profile-picture-1080.png](assets/profile-picture-1080.png) |

### Rules

- **Match the logo to the background.** The main logo has white letters, so use it on Night `#0B1220` or Navy `#0F172A`. On white or very light backgrounds, use the version with navy letters. It is the only approved recolor.
- **Leave space around it.** Keep empty space on every side at least as wide as one speed line is long.
- **Minimum size:** full logo 120 px wide on screen; D mark 32 px.
- **Don't** stretch, rotate, recolor (beyond the two versions above), add shadows or outlines, or place it over busy photos.
- **Don't** redraw the wordmark in another font.

### Writing the name

- In sentences, write **dawn** in lowercase: "dawn checks your resume against the job."
- At the start of a sentence, lowercase is still fine; rewrite the sentence if it looks odd.
- The uppercase **DAWN** appears only inside the logo artwork.
- Never "Dawn App", "DawnAI", or "D.A.W.N."

### Dee, the mascot

![Dee's eight poses](assets/dee-poses.svg)

Dee is a rooster shaped like the D of the logo: the one who is up at dawn. Dee keeps people company in the app and on the website. Dee is not the logo and never replaces it.

| Pose | Use it for |
| --- | --- |
| Hello | A welcome |
| Goodbye | The end of a page |
| Reading | dawn is working on something |
| Found | The resume proves it |
| Missing | A gap, said honestly |
| Edit | Rewording a line |
| Crow | Good news |
| Sleep | Nothing here yet |

- **One Dee at a time**, in the pose that fits what is happening.
- **Dee stands on something:** a line or the top edge of a panel, never floating.
- **Don't** redraw or recolor Dee.
- Dee is drawn in [web/src/components/dee.tsx](../../web/src/components/dee.tsx). After changing it, run `node docs/brand/render-dee.cjs` to update the picture above.

---

## 3. Color

Colors come from the logo and from the app's own theme in [web/src/styles.css](../../web/src/styles.css).

### Core palette

| Swatch | Name | HEX | RGB | Use |
| --- | --- | --- | --- | --- |
| ![](https://placehold.co/40x40/0B1220/0B1220.png) | **Night** | `#0B1220` | 11, 18, 32 | Main background for social posts |
| ![](https://placehold.co/40x40/0F172A/0F172A.png) | **Navy** | `#0F172A` | 15, 23, 42 | Backgrounds, text on dawn Teal buttons, text on white |
| ![](https://placehold.co/40x40/00F0D4/00F0D4.png) | **Sunrise Mint** | `#00F0D4` | 0, 240, 212 | Gradient start, highlights |
| ![](https://placehold.co/40x40/00BCE8/00BCE8.png) | **Morning Sky** | `#00BCE8` | 0, 188, 232 | Gradient end |
| ![](https://placehold.co/40x40/5DEAD5/5DEAD5.png) | **dawn Teal** | `#5DEAD5` | 93, 234, 213 | Buttons, links, labels and accents on **dark** |

### Supporting colors

| Swatch | Name | HEX | Use |
| --- | --- | --- | --- |
| ![](https://placehold.co/40x40/F1F5F9/F1F5F9.png) | **Cloud** | `#F1F5F9` | Headlines and body text on dark; light backgrounds |
| ![](https://placehold.co/40x40/94A3B8/94A3B8.png) | **Mist** | `#94A3B8` | Secondary text on dark |
| ![](https://placehold.co/40x40/1E293B/1E293B.png) | **Slate** | `#1E293B` | Cards and panels on dark |
| ![](https://placehold.co/40x40/137169/137169.png) | **Deep Teal** | `#137169` | Buttons, links and teal text on **light** backgrounds |
| ![](https://placehold.co/40x40/E9EFF3/E9EFF3.png) | **Panel** | `#E9EFF3` | Tinted panels on white in the app |

### Signature gradient

```css
background: linear-gradient(90deg, #00F0D4 0%, #00BCE8 100%);
```

Use it on social images only: the key words in a headline, the button, and thin "horizon" lines. Use it once or twice per image, not everywhere. The app and website use solid colors instead.

### Buttons in the app and on the website

| Background | Button | Text on it |
| --- | --- | --- |
| Dark | dawn Teal `#5DEAD5` | Navy |
| Light | Deep Teal `#137169` | White |

One main button per area. Other buttons are an outline or plain text.

### Proportion

On social images, roughly **70% Night/Navy, 20% Cloud/Mist text, 10% Mint/Teal accent.** The accent should feel like the first light on a dark sky.

### Contrast (accessibility)

| Pairing | Result |
| --- | --- |
| Cloud on Night | Excellent, use for all body text |
| dawn Teal on Night | Excellent |
| Mist on Night | Good, for secondary text only |
| Navy text on dawn Teal | Excellent, use for buttons on dark |
| Navy text on Mint/Sky gradient | Good, use for buttons on social images |
| Deep Teal on white, or white on Deep Teal | Good |
| **Mint or dawn Teal on white** | **Fails. Don't use for text** |

---

## 4. Typography

dawn uses two free typefaces.

| Typeface | Use it for |
| --- | --- |
| **Inter** ([Google Fonts](https://fonts.google.com/specimen/Inter)) | Social images, the website, sign-in and sign-up |
| **Archivo** ([Google Fonts](https://fonts.google.com/specimen/Archivo)) | The app once you are signed in |

Don't mix them on one page or image. Resumes use the font their owner chooses, so neither rule applies to them.

### In the app (Archivo)

| Role | Weight | Size |
| --- | --- | --- |
| Page title | SemiBold 600, slightly wide (106%) | 30–40 px |
| Section title | SemiBold 600, slightly wide (106%) | 22 px |
| Body | Regular 400 | 16 px |
| Button and link | SemiBold 600 | 16 px |

Sentence case everywhere. No ALL CAPS labels.

### On social images (Inter)

| Role | Weight | Size guide (1080 px post) | Style |
| --- | --- | --- | --- |
| Headline | ExtraBold 800 | 80–110 px | Tight letter spacing (−3%), line height 1.05 |
| Eyebrow / label | Bold 700 | 24–28 px | ALL CAPS, wide spacing (+18%), dawn Teal |
| Body | Medium 500 | 30–38 px | Mist color, line height 1.4 |
| Button | Bold 700 | 30–36 px | Navy on gradient pill |

**Headline trick:** write the headline in Cloud and color the last few words with the gradient. "Build a resume that **gets noticed.**"

If Inter isn't available (for example in Canva), use **Plus Jakarta Sans** or **Poppins** as a close substitute.

---

## 5. Visual style

### The app and website: flat and calm

- **Flat panels.** White and Panel in light mode, solid dark navy in dark mode. No glass, blur, glow or gradient.
- **Lines before boxes.** Separate sections with space and a thin line. Use a panel only for something that stands apart.
- **Small corners.** Buttons and fields have 6 px corners, never pills. Panels in the app are square; the website, sign-in and sign-up use softer ones of about 16 px.
- **Teal means "you can press this" or "this is proven".** Don't use it as decoration.
- **Resume paper is always white**, in light and dark mode.
- **Light and dark mode are equals.** Check every design in both.

### Social images: dark sky, rising light

- **The sky.** Backgrounds are Night to Navy, with a soft teal glow rising from the bottom edge.
- **The horizon line.** A thin 2 px line that fades in from the sides in the Mint-to-Sky gradient. It is our signature detail.
- **Lots of space.** One idea per image. If a post needs a scroll of text, make it a carousel.
- **Rounded shapes.** Pill buttons, and cards with a ~14 px corner radius. These are for social images only.

### Everywhere

- **Show the product.** Screenshots of the Builder, a match check, and Applications beat stock photos.
- **Photos (if used):** real people, natural morning light, calm workspaces. No staged handshakes or "thumbs up at laptop".
- **Icons:** simple outline icons ([Lucide](https://lucide.dev), the set the app already uses), in Cloud or dawn Teal.

---

## 6. Voice and tone

dawn sounds like **a calm, honest friend who has hired people before.** Encouraging, never pushy.

| We are | We are not |
| --- | --- |
| Clear | Full of jargon ("leverage synergies") |
| Encouraging | Over-hyped ("🔥 GUARANTEED JOB 🔥") |
| Honest | Making promises we can't keep |
| Practical | Vague ("just be yourself") |
| Warm | Cutesy or sarcastic about job loss |

### Writing rules

1. **Short sentences.** One idea each.
2. **Talk to "you".** "Your resume", not "users' resumes".
3. **Show, don't claim.** Give a before/after example instead of saying "powerful AI".
4. **Never promise a job, an interview, or a specific ATS pass rate.** Say "see what matches" or "know what's missing" instead.
5. **Be kind about the hard parts.** Rejection and gaps are normal; say so.
6. **Emoji:** at most one or two per post, and only ones that add meaning (☀️ ✅ 📄).

### Words we like

fresh start · clear · your own words · see why · step by step · ready to send · match · tailor · track

### Words we avoid

guaranteed · hack · beat the bots · secret trick · revolutionary · 10x · dream job (overused)

---

## 7. Messaging

### Taglines

- **Primary:** Build a resume that gets noticed.
- **Brand line:** A fresh start for your job search.
- **Short / social:** New day. New resume.

### Elevator pitch (one sentence)

> dawn helps you build a clear resume, check it against the job you want, tailor it in your own words, and track every application in one place.

### Feature messages

| Feature | Headline | Supporting line |
| --- | --- | --- |
| Resume Builder | Blank page to finished resume. | Seven guided steps, designed templates, and a live preview. |
| Check against a job | Know your score before you apply. | Paste the job description. See what matches, what's missing, and why. |
| Tailoring | One resume. Every job. | A tailored copy for each role, using only skills you confirm. |
| Check the resume on its own | A health check for your resume. | Spelling, structure, and wording. No job description needed. |
| Import | Already have a resume? Start there. | Upload a PDF, DOCX, or TXT and keep editing in the Builder. |
| Applications | Every application, one place. | From Saved to Offer, with the exact resume you sent. |
| Cover letters | A cover letter that sounds like you. | Built from your own resume, not made-up facts. |
| Honest AI | AI that suggests. You decide. | dawn checks every suggestion against what you wrote. |

---

## 8. Social media

### Profile setup

| Platform | Profile picture | Cover / banner |
| --- | --- | --- |
| LinkedIn | [profile-picture-1080.png](assets/profile-picture-1080.png) | [linkedin-banner-1584x396.png](assets/linkedin-banner-1584x396.png) |
| X (Twitter) | [profile-picture-1080.png](assets/profile-picture-1080.png) | [x-header-1500x500.png](assets/x-header-1500x500.png) |
| Facebook | [profile-picture-1080.png](assets/profile-picture-1080.png) | [facebook-cover-1640x624.png](assets/facebook-cover-1640x624.png) |
| Instagram / TikTok | [profile-picture-1080.png](assets/profile-picture-1080.png) | — |
| Website link preview | — | [link-preview-1200x630.png](assets/link-preview-1200x630.png) |

The profile picture works in a circle crop. The LinkedIn banner keeps the logo on the right so your profile photo doesn't cover it.

### Bio

**Short (X, Instagram, TikTok, ~150 characters):**

> Build, check, and tailor your resume. Track every application. ☀️ A fresh start for your job search.

**LinkedIn "About":**

> dawn is a job-search workspace. Build a resume with guided steps and designed templates, check it against a job description and see exactly why it scores the way it does, tailor a copy for each role in your own words, and track every application from Saved to Offer. AI is optional and only ever a suggestion: dawn checks it against what you wrote, so your resume stays yours.

### Post templates

| Template | File | Good for |
| --- | --- | --- |
| Feature post (4:5) | [post-feature-1080x1350.png](assets/post-feature-1080x1350.png) | Announcing or explaining a feature |
| Tip post (4:5) | [post-tip-1080x1350.png](assets/post-tip-1080x1350.png) | Weekly resume tips with a before/after |
| Story (9:16) | [story-1080x1920.png](assets/story-1080x1920.png) | Instagram/Facebook Stories, TikTok cover |

To make new versions with different text, edit the `assets` list in [render-assets.cjs](render-assets.cjs) and run, from the project root:

```powershell
node docs/brand/render-assets.cjs
```

### Content pillars

| Pillar | Share of posts | Examples |
| --- | --- | --- |
| **Resume tips** | 40% | Before/after bullets, ATS myths vs facts, what to cut |
| **Product** | 25% | Feature walkthroughs, short screen recordings, "how to tailor in 60 seconds" |
| **Job-search support** | 20% | Interview prep, follow-up email templates, handling rejection |
| **Community** | 15% | User wins (with permission), polls, Q&A, "resume roast" requests |

### Suggested weekly rhythm

| Day | Post |
| --- | --- |
| Monday | **Fresh Start Monday:** one resume tip (tip template) |
| Wednesday | Product feature or short demo video |
| Friday | Job-search support or community post |

### Sample captions

**Tip post**

> Your bullet points should answer "so what?" ☀️
>
> ❌ Responsible for monthly reports.
>
> ✅ Built monthly sales reports that cut close time by 2 days.
>
> Start with what you did. End with the result. Save this for your next update.

**Feature post (check against a job)**

> Ever wondered why a resume gets filtered out?
>
> Paste a job description into dawn and check your resume against it. You'll see which skills match, which are missing, and why your score is what it is. No mystery numbers.

**Honest AI post**

> AI can help you word things better. It shouldn't make things up.
>
> In dawn, every AI suggestion is checked against your own resume, and nothing changes until you accept it. Your story, said clearly.

**Launch post**

> Job searching is hard enough. Your resume shouldn't be.
>
> dawn is here: build a resume step by step, check it against the job you want, tailor it in your own words, and track every application in one place.
>
> A fresh start for your job search. ☀️

### Hashtags

Use 3–5 per post, mixing broad and specific:

`#ResumeTips` `#JobSearch` `#CareerAdvice` `#ATS` `#JobHunting` `#Hiring` `#CareerChange` `#NewGrad` `#FreshStart`

Brand tag: `#StartAtDawn`

---

## 9. Quick checklist before you post

- [ ] Dark background, logo not stretched or recolored
- [ ] One clear idea; headline reads in under 3 seconds
- [ ] Gradient used on only the key words or the button
- [ ] Text is Cloud or Mist on dark (never Mint on white)
- [ ] Written as "dawn", lowercase, in captions
- [ ] No promises of jobs, interviews, or pass rates
- [ ] 3–5 hashtags, at most one or two emoji
