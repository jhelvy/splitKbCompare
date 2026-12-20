# Deploy plan: replace the R Shiny app with this site

Goal: https://jhelvy.github.io/splitKbCompare/ serves this static site, from the
original repo (jhelvy/splitKbCompare), keeping its stars, forks, issues and
history. The R Shiny version is preserved at a tag.

Current state of jhelvy/splitKbCompare: default branch `master`; Pages built
from `master` at `/` (legacy), where `index.html` iframes
https://jhelvy.shinyapps.io/splitkbcompare/.

Do this once everything here is committed and pushed to
jhelvy/splitKbCompare-static `main`.

## 1. Preserve the R version

In the local clone of the original repo:

```sh
cd ~/gh/keyboards/splitKbCompare
git checkout master && git pull
git tag -a r-shiny-final -m "Final R Shiny version"
git push origin r-shiny-final
gh release create r-shiny-final --repo jhelvy/splitKbCompare \
  --title "R Shiny version (final)" \
  --notes "The last version of the app built with R Shiny and magick. The site has since been rewritten as a static SvelteKit app."
```

Optionally also keep a branch: `git branch r-shiny && git push origin r-shiny`.

## 2. Build the replacement branch

```sh
git checkout -b sveltekit
git rm -r -q .
# keep the Illustrator master and the original source drawings
git checkout master -- images/overlays.ai images/raw
mkdir -p source
git mv images/overlays.ai source/overlays.ai
git mv images/raw source/raw
git commit -m "Remove R Shiny app (kept at tag r-shiny-final)"

git remote add static https://github.com/jhelvy/splitKbCompare-static.git
git fetch static
git merge --allow-unrelated-histories static/main -m "Merge SvelteKit static version"
git push -u origin sveltekit
```

The tree is empty apart from `source/overlays.ai` and `source/raw/` when the
merge runs, so there are no conflicts. Both histories are kept.

Check locally before opening the PR: `npm ci && npm run check && npm run build`.

## 3. Open the PR

```sh
gh pr create --repo jhelvy/splitKbCompare --base master --head sveltekit \
  --title "Replace the R Shiny app with a static SvelteKit site" \
  --body "Rewrites the app as a static site deployed to GitHub Pages. The R version is kept at tag r-shiny-final."
```

## 4. Switch Pages to GitHub Actions, then merge

Switch the Pages source right before merging (the deploy workflow cannot
publish while Pages builds from the branch):

```sh
gh api -X PUT repos/jhelvy/splitKbCompare/pages -f build_type=workflow
```

(or Settings > Pages > Build and deployment > Source: GitHub Actions)

Merge the PR (use a merge commit, not squash, to keep the history). The push
to `master` runs `.github/workflows/deploy.yml`, which builds with
`BASE_PATH=/splitKbCompare` and publishes. Watch it with `gh run watch`.

Check https://jhelvy.github.io/splitKbCompare/: redirect to /compare, overlay,
PDF download, /keyboards, /add (the issue link opens on jhelvy/splitKbCompare).

## 5. Afterwards

- Optional: rename `master` to `main`
  (`gh api -X POST repos/jhelvy/splitKbCompare/branches/master/rename -f new_name=main`).
  The workflow runs on either.
- Archive jhelvy/splitKbCompare-static: point its README at the main repo, then
  `gh repo archive jhelvy/splitKbCompare-static`.
- Shut down the shinyapps.io app when ready (`rsconnect::terminateApp("splitkbcompare")` in R).
- Triage the open "add keyboard" issues: point them to the /add page.
