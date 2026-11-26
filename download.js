const downloadButton = document.getElementById('windows-download');
const configuredRepository = document.querySelector('meta[name="github-repository"]')?.content.trim();
const githubPagesOwner = location.hostname.match(/^([^.]+)\.github\.io$/i)?.[1];
const projectName = location.pathname.split('/').filter(Boolean)[0];
const pagesRepository = githubPagesOwner && projectName ? `${githubPagesOwner}/${projectName}` : '';
const repository = configuredRepository || pagesRepository;

if (repository && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
  downloadButton.href = `https://github.com/${repository}/releases/latest/download/NinjaMushroomQuest.exe`;
  downloadButton.removeAttribute('aria-disabled');
  downloadButton.removeAttribute('title');
} else {
  downloadButton.title = 'Set the github-repository meta tag to owner/repository to enable downloads.';
}