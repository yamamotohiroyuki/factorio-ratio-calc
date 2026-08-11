import type { Dataset } from '../lib/dataset';
import { iconIdForItem, iconIdForRecipe } from '../lib/dataset';

const SHEET_W = 2044;
const SHEET_H = 1978;
const CELL = 64;
const SHEET_URL = './data/spa/icons.webp';

interface Props {
  d: Dataset;
  /** アイテムID */
  item?: string;
  /** レシピID（item より優先） */
  recipe?: string;
  size?: number;
  title?: string;
}

export function Icon({ d, item, recipe, size = 32, title }: Props) {
  const iconId = recipe ? iconIdForRecipe(d, recipe) : item ? iconIdForItem(d, item) : undefined;
  const ic = iconId ? d.iconRec[iconId] : undefined;
  const s = size / CELL;
  const label = title ?? (recipe ? d.recipeName(recipe) : item ? d.itemName(item) : '');

  if (!ic) {
    return (
      <span
        className="inline-block flex-none rounded-sm border border-dashed border-line text-center align-middle text-[10px] text-muted"
        style={{ width: size, height: size }}
        title={label}
      >
        ?
      </span>
    );
  }
  return (
    <span
      className="pixelated inline-block flex-none bg-no-repeat align-middle"
      title={label}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${SHEET_URL})`,
        backgroundSize: `${SHEET_W * s}px ${SHEET_H * s}px`,
        backgroundPosition: `-${ic.x * s}px -${ic.y * s}px`,
      }}
    />
  );
}
