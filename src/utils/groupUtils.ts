import type { VectorComponent, VectorGroup } from '../types/vector';

/**
 * Checks if a component matches a group's criteria
 */
export const componentMatchesGroup = (component: VectorComponent, group: VectorGroup): boolean => {
  const matchTypes = group.match_type.split(',').map(t => t.trim());
  if (!matchTypes.includes(component.type)) {
    return false;
  }

  const pattern = group.match_name.replace(/\*/g, '.*');
  const regex = new RegExp(pattern, 'i');

  return regex.test(component.name) || regex.test(component.id);
};

/**
 * Groups components based on group definitions
 * Specific groups take priority over Global group
 */
export const groupComponents = (
  components: VectorComponent[],
  groups: VectorGroup[]
): { [groupId: string]: VectorComponent[] } => {
  const groupedComponents: { [groupId: string]: VectorComponent[] } = {};
  const assignedComponents = new Set<string>();

  groups.forEach(group => {
    groupedComponents[group.id] = [];
  });

  const sortedGroups = groups.sort((a, b) => {
    const aIsGlobal = a.name === 'Global' || a.id === 'Global';
    const bIsGlobal = b.name === 'Global' || b.id === 'Global';

    if (aIsGlobal && !bIsGlobal) return 1;
    if (!aIsGlobal && bIsGlobal) return -1;

    const aSpecificity = a.match_name.replace(/\*/g, '').length;
    const bSpecificity = b.match_name.replace(/\*/g, '').length;

    return bSpecificity - aSpecificity;
  });

  components.forEach(component => {
    if (assignedComponents.has(component.id)) {
      return;
    }

    const matchingGroups = sortedGroups.filter(group => componentMatchesGroup(component, group));

    if (matchingGroups.length > 0) {
      let bestGroup = matchingGroups[0];

      if (matchingGroups.length > 1) {
        bestGroup = matchingGroups.reduce((best, current) => {
          if (best.name === 'Global' && current.name !== 'Global') return current;
          if (current.name === 'Global' && best.name !== 'Global') return best;

          const bestPattern = best.match_name.replace(/\*/g, '');
          const currentPattern = current.match_name.replace(/\*/g, '');

          if (bestPattern === '' && currentPattern !== '') return current;
          if (currentPattern === '' && bestPattern !== '') return best;

          const bestIndex = component.name.lastIndexOf(bestPattern);
          const currentIndex = component.name.lastIndexOf(currentPattern);

          if (currentIndex > bestIndex) return current;
          if (bestIndex > currentIndex) return best;

          return currentPattern.length > bestPattern.length ? current : best;
        });
      }

      groupedComponents[bestGroup.id].push(component);
      assignedComponents.add(component.id);
    }
  });

  return groupedComponents;
};

/**
 * Calculates bounding box for a group of components
 */
export const calculateGroupBounds = (
  components: VectorComponent[]
): {
  x: number;
  y: number;
  width: number;
  height: number;
} => {
  if (components.length === 0) {
    return { x: 0, y: 0, width: 400, height: 300 };
  }

  const padding = 50;
  const nodeWidth = 200;
  const nodeHeight = 80;

  const minX = Math.min(...components.map(c => c.position.x)) - padding;
  const minY = Math.min(...components.map(c => c.position.y)) - padding;
  const maxX = Math.max(...components.map(c => c.position.x + nodeWidth)) + padding;
  const maxY = Math.max(...components.map(c => c.position.y + nodeHeight)) + padding;

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
};
