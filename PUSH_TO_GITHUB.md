# Push this project to your GitHub account (Windows PowerShell)

The connected GitHub account is `haru1255`. The `ai-gym-trainer` remote repository has not been created yet, so create it once on GitHub before running `git push`.

## 1. Create an empty GitHub repository

Open <https://github.com/new> and use:

- Owner: `haru1255`
- Repository name: `ai-gym-trainer`
- Visibility: Public or Private (your choice)
- Do **not** add a README, `.gitignore`, or license (this project already has its own files).

## 2. Extract this ZIP

Extract the folder `ai-gym-trainer` somewhere convenient, for example:

`C:\Users\harsh\ai-gym-trainer`

## 3. Push from PowerShell

Open PowerShell in the extracted project folder and run these commands one at a time:

```powershell
git init
git add .
git commit -m "Build initial mobile pose tracking prototype"
git branch -M main
git remote add origin https://github.com/haru1255/ai-gym-trainer.git
git push -u origin main
```

If Git asks you to sign in, complete the browser sign-in prompt.

## 4. Enable GitHub Pages

1. Open the repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **GitHub Actions** as the source.
4. Open the **Actions** tab and check that **Deploy FormLab to GitHub Pages** succeeds.
5. Open the published HTTPS URL shown by the deployment.

The deployed HTTPS page is how you test your phone camera. Do not use a plain `http://192.168...` LAN address for mobile camera testing.
