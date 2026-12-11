import { CAFE_MENU_RECIPES, CAFE_ENDINGS, LEMON_WARM_MS, STARS_COOL_MS } from "../../shared/cafe-menu.mjs";
import type { bakeCarryView } from "../../shared/bake-carry.mjs";
import { TEAS } from "../../shared/bake-carry.mjs";
import { useVisitsStore, type VisitPlayer } from "../game/visits";
import type { ReactNode } from "react";

type Round = ReturnType<typeof bakeCarryView>;
type Props = {
  round: Round;
  baking: boolean;
  role: VisitPlayer["id"];
  friendName: string;
  available: boolean;
  atCounter: boolean;
  atTable: boolean;
  time: number;
};

const recipeName = (recipe: string) => CAFE_MENU_RECIPES[recipe as keyof typeof CAFE_MENU_RECIPES]?.name;

export function cafeMenuStep({ round, baking, role, friendName, available, atCounter, atTable, time }: Props): {
  details?: ReactNode; primary?: ReactNode; cue?: string;
} {
  const menu = round.menu;
  if (!menu) return {};
  const action = useVisitsStore.getState().bakeCarryAction;
  if (round.phase === "menu") {
    const selected = baking ? menu.recipe : menu.tea;
    const options = baking ? Object.entries(CAFE_MENU_RECIPES).map(([id, recipe]) => [id, recipe.name])
      : TEAS.map((tea) => [tea, tea]);
    return {
      cue: menu.ready[role] ? `Waiting for ${friendName} to choose.`
        : baking ? "Choose what to bake." : "Choose a tea for both cups.",
      details: <>
        <dl className="banquet-menu-card" aria-label="Our picnic menu">
          <div><dt>{baking ? "Your bake" : `${friendName}’s bake`}</dt><dd>{recipeName(menu.recipe) ?? "Choosing a recipe"}</dd></div>
          <div><dt>{baking ? `${friendName}’s tea` : "Your tea"}</dt><dd>{menu.tea ?? "Choosing a tea"}</dd></div>
        </dl>
        {!round.guided && <label className="banquet-select">{baking ? "Cookie recipe" : "Picnic tea"}
          <select value={selected ?? ""} disabled={!available || menu.ready[role]} onChange={(event) => action("choose-menu", event.currentTarget.value)}>
            <option value="" disabled>{baking ? "Choose a recipe" : "Choose a tea"}</option>
            {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>}
        {menu.recipe && <small>{CAFE_MENU_RECIPES[menu.recipe as keyof typeof CAFE_MENU_RECIPES]?.hint}</small>}
      </>,
      primary: round.guided ? menu.ready[role] ? null
        : <div className="banquet-actions banquet-menu-choices" role="group" aria-label={baking ? "Cookie recipe" : "Picnic tea"}>
          {options.map(([id, name]) => <button type="button" className="banquet-primary" key={id}
            disabled={!available} onClick={() => action("choose-menu", id)}>{name}</button>)}
        </div>
        : <button type="button" className="banquet-primary" disabled={!available || !selected || menu.ready[role]}
        onClick={() => action("lock-menu")}>{menu.ready[role] ? "Choice confirmed" : "Confirm my choice"}</button>,
    };
  }
  if (round.phase === "finish-tray") {
    const isLemon = menu.recipe === "lemon";
    const check = isLemon ? baking : !baking;
    const elapsed = Math.max(0, (menu.coolingPausedAt || time) - menu.batchAt);
    const seconds = Math.ceil(Math.max(0, (isLemon ? LEMON_WARM_MS : STARS_COOL_MS) - elapsed) / 1000);
    const timer = isLemon ? seconds ? `Warm for ${seconds}s` : "The glaze window has passed" : seconds ? `Cooling for ${seconds}s` : "Firm enough to check";
    const disabled = !atCounter || !available;
    if (menu.batch === "crumble") return {
      cue: baking ? "Roll the crumbs into a new dessert." : `Waiting for ${friendName} to finish dessert.`,
      details: <p role="status">{isLemon ? "The glaze cracked as the tray cooled." : "A star broke while it was still soft."} The crumbs will go into sundaes.</p>,
      primary: baking && <button className="banquet-primary" disabled={disabled} onClick={() => action("rescue-batch")}>Make crumble sundaes</button>,
    };
    return {
      cue: round.guided && check === menu.checked
        ? `${friendName} ${check ? isLemon ? "is glazing the blossoms" : "is packing the stars" :
          isLemon ? "is checking the tray" : "is checking a star"} · ${timer}` : timer,
      details: <p>{check ? menu.checked ? `Waiting for ${friendName} to finish the tray.`
        : isLemon ? "Check the warmth so your partner can glaze." : "Check a star after it firms up. A soft star can crumble."
        : menu.checked ? isLemon ? "The tray is checked. Glaze the blossoms now." : "The stars are firm. Pack them for the picnic."
          : `Waiting for ${friendName} to check the tray.`}</p>,
      primary: check && !menu.checked
        ? <button className="banquet-primary" disabled={disabled} onClick={() => action("check-batch")}>{isLemon ? "Check the warmth" : "Check a cocoa star"}</button>
        : !check && menu.checked
          ? <button className="banquet-primary" disabled={disabled} onClick={() => action("finish-batch")}>
            {isLemon ? seconds ? "Glaze the blossoms" : "Check the cooled glaze" : "Pack the cocoa stars"}
          </button> : null,
    };
  }
  if (round.phase === "close-picnic") return {
    cue: baking ? menu.packed ? `Waiting for ${friendName} to finish the picnic.` : "Pack a cookie to share."
      : menu.packed ? "Choose what to do with the leftovers." : `${friendName} is packing the leftovers.`,
    details: <>
      <p>{menu.batch === "sundae" ? "Crumble sundaes" : recipeName(menu.recipe)} · {menu.tea}</p>
      <button type="button" disabled={!available || !atTable || !!round.tasted[role]} onClick={() => action("taste")}>
        {round.tasted[role] ? "Dessert tasted" : "Taste your dessert"}
      </button>
      {!baking && <label className="banquet-select">After the picnic
        <select value={menu.ending ?? ""} disabled={!available || !atTable} onChange={(event) => action("choose-ending", event.currentTarget.value)}>
          <option value="" disabled>Choose an ending</option>
          {Object.entries(CAFE_ENDINGS).map(([id, ending]) => <option key={id} value={id}>{ending.choice}</option>)}
        </select>
      </label>}
      {menu.ending && <p>{CAFE_ENDINGS[menu.ending as keyof typeof CAFE_ENDINGS]?.choice}</p>}
    </>,
    primary: baking
      ? <button className="banquet-primary" disabled={!available || !atTable || menu.packed} onClick={() => action("pack-leftovers")}>
        {menu.packed ? "Leftovers packed" : "Pack leftovers"}
      </button>
      : <button className="banquet-primary" disabled={!available || !atTable || !menu.packed || !menu.ending}
        onClick={() => action("finish-picnic")}>Finish our picnic</button>,
  };
  return {};
}
