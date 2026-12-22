# Pede ao GitHub para gerar o painel agora. Tarefa do Windows "Painel do Kindle - acionar GitHub" (a cada 2 h, 6h10 a 22h10).
# Nao mexe nos arquivos nem no ramo principal: so atualiza o ramo "acionar".
$env:GIT_TERMINAL_PROMPT = '0'; $env:GCM_INTERACTIVE = 'never'
Set-Location $PSScriptRoot
git fetch -q origin main; if ($LASTEXITCODE) { exit 1 }
$commit = git commit-tree 'origin/main^{tree}' -p origin/main -m 'Acionado pelo PC'; if ($LASTEXITCODE) { exit 2 }
git push -q --force origin "${commit}:refs/heads/acionar"; if ($LASTEXITCODE) { exit 3 }
exit 0
