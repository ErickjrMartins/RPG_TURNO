# Conjuntos visuais de equipamento

O Relicário continua responsável pelos atributos, pelo nível exigido, pelas classes elegíveis e pelo vínculo com o portador. O identificador visual de um manto é o ID de seu modelo no catálogo de relíquias, sem o sufixo da instância na Bolsa. O perfil guarda os slots e os IDs anteriores que podem servir de aparência temporária. O mesmo formato se aplica ao save local e à campanha da conta.

## Cadastro de um conjunto

1. Disponha os arquivos oficiais WebP transparentes diretamente em `public/assets/`. Use nomes únicos, em minúsculas e com hífens.
2. Adicione um JSON em `src/content/equipment-outfits/`. Defina `id` com o identificador do modelo no slot `mantle`. Use `base` para substituir a roupa inicial.
3. Cadastre as variantes disponíveis. As chaves combinam `warrior`, `archer` ou `mage` com `masculine` ou `feminine`. Cada variante deve representar a mesma identidade do herói em todas as poses.
4. Gere a build. O jogo carrega primeiro a variante pedida e só muda a aparência depois de decodificar e validar todas as suas imagens. Arquivos ausentes, incompatíveis ou inválidos deixam disponível o conjunto anterior. Desequipar o manto retorna ao conjunto inicial.

Exemplo de formato para uma variante. Repita a entrada para os demais personagens com seus próprios arquivos oficiais.

```json
{
  "id": "ash-mantle",
  "variants": {
    "warrior-feminine": {
      "front": "ash-vanguarda-frente.webp",
      "back": "ash-vanguarda-costas.webp",
      "side": "ash-vanguarda-lateral.webp",
      "attack": "ash-vanguarda-ataque.webp",
      "walk": "ash-vanguarda-caminhada.webp",
      "motion": {
        "warrior": "ash-vanguarda-golpes.webp"
      }
    }
  }
}
```

## Formatos e alinhamento

| Campo | Formato | Uso |
| --- | --- | --- |
| `front`, `back`, `side`, `attack` | 512 × 512 px | Retrato frontal, orientação vertical no mapa, repouso lateral e pose dos ataques genéricos. |
| `walk` | 2048 × 1536 px, 4 × 3 quadros | 12 quadros de caminhada lateral. |
| `walkFront`, `walkBack` | 2048 × 1536 px, 4 × 3 quadros, opcionais | 12 quadros de caminhada vertical. Na ausência da sequência, o mapa apresenta a pose estática correspondente. |
| `motion` | 2048 × 2048 px por arquivo, 4 × 4 quadros | Quadros em ordem de leitura. Vanguarda usa `warrior`. Atirador usa `shot` e `barrage`. Canalizador usa `spark` e `rain`. |
| `selection` | 2048 × 2048 px, 4 × 4 quadros, opcional | Animação de seleção da roupa inicial. Na ausência da sequência com um conjunto `base`, a seleção usa a frente estática. |

Use a âncora no centro inferior de cada célula (x 256, y 512), a mesma altura do corpo e a mesma linha de apoio dos pés em todas as imagens. As imagens laterais devem olhar para a direita. O renderizador espelha conforme a direção do deslocamento. Preserve margens laterais para o alcance de armas em movimento.

A Vanguarda usa os quadros 0–5 para corrida, 6–8 para preparação e golpe e 9–12 para recuperação quando prevista pela animação. Disparo e Rajada Dupla usam os quadros 0–15. Centelha e Chuva Astral usam 0–11. Mantenha a ordem ao desenhar as novas sequências para preservar os instantes de movimento, efeitos, som e dano. As células sem uso podem ficar transparentes.

O catálogo seleciona um corpo completo por herói. Máscaras, projeções e manifestações do sistema de Indumentárias continuam sobrepostas. O ponto de composição pode receber camadas adicionais por slot em uma etapa futura. As salas compartilham somente o identificador visual que aponta para os arquivos cadastrados no jogo.
