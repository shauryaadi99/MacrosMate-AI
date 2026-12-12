const DIETARY_DESCRIPTIONS = {
  non_vegetarian:
    'Non-vegetarian (no restriction—eats both vegetarian and non-vegetarian foods; never restrict to meat-only)',
  vegetarian: 'Vegetarian (plant-based and dairy; no meat, poultry, fish, or eggs)',
  eggetarian: 'Eggetarian (vegetarian plus eggs; no meat, poultry, or fish)',
  vegan: 'Vegan (strictly plant-based; no meat, fish, eggs, dairy, or animal products)',
  pescatarian: 'Pescatarian (vegetarian plus seafood/fish; no poultry or red meat)',
  other: 'Flexible / unspecified',
};

/**
 * Translates stored dietaryPreference enum into an unambiguous prompt description
 * so AI models never confuse `non_vegetarian` with "meat-only".
 * @param {string} [preference]
 * @returns {string}
 */
export function describeDietaryPreference(preference) {
  return DIETARY_DESCRIPTIONS[preference] || DIETARY_DESCRIPTIONS.other;
}
