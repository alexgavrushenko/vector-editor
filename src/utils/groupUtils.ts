import type { VectorComponent, VectorGroup } from '../types/vector';

/**
 * Checks if a component matches a group's criteria
 */
export const componentMatchesGroup = (component: VectorComponent, group: VectorGroup): boolean => {
  // Check if component type matches group's match_type
  const matchTypes = group.match_type.split(',').map(t => t.trim());
  if (!matchTypes.includes(component.type)) {
    return false;
  }

  // Check if component name matches the pattern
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
  
  // Initialize empty arrays for each group
  groups.forEach(group => {
    groupedComponents[group.id] = [];
  });

  // Sort groups to put Global group last and prioritize more specific patterns
  const sortedGroups = groups.sort((a, b) => {
    const aIsGlobal = a.name === 'Global' || a.id === 'Global';
    const bIsGlobal = b.name === 'Global' || b.id === 'Global';
    
    if (aIsGlobal && !bIsGlobal) return 1;
    if (!aIsGlobal && bIsGlobal) return -1;
    
    // For non-Global groups, prioritize more specific patterns
    // Groups with more specific patterns (fewer wildcards, longer names) come first
    const aSpecificity = a.match_name.replace(/\*/g, '').length;
    const bSpecificity = b.match_name.replace(/\*/g, '').length;
    
    return bSpecificity - aSpecificity;
  });

  console.log('Group matching order:', sortedGroups.map(g => g.name));

  // Assign components to groups (best match wins, not just first match)
  components.forEach(component => {
    if (assignedComponents.has(component.id)) {
      return;
    }
    
    // Find all matching groups
    const matchingGroups = sortedGroups.filter(group => componentMatchesGroup(component, group));
    
    if (matchingGroups.length > 0) {
      // If multiple matches, prioritize by pattern specificity and position in name
      let bestGroup = matchingGroups[0];
      
      if (matchingGroups.length > 1) {
        // For components with multiple matches, pick the most specific one
        bestGroup = matchingGroups.reduce((best, current) => {
          // Global group should always be last choice
          if (best.name === 'Global' && current.name !== 'Global') return current;
          if (current.name === 'Global' && best.name !== 'Global') return best;
          
          const bestPattern = best.match_name.replace(/\*/g, '');
          const currentPattern = current.match_name.replace(/\*/g, '');
          
          // Wildcard-only patterns are least specific
          if (bestPattern === '' && currentPattern !== '') return current;
          if (currentPattern === '' && bestPattern !== '') return best;
          
          // Check which pattern appears last in the component name (usually more specific)
          const bestIndex = component.name.lastIndexOf(bestPattern);
          const currentIndex = component.name.lastIndexOf(currentPattern);
          
          // Prefer the pattern that appears later in the name, or longer pattern if same position
          if (currentIndex > bestIndex) return current;
          if (bestIndex > currentIndex) return best;
          
          // If same position, prefer longer pattern
          return currentPattern.length > bestPattern.length ? current : best;
        });
        
        console.log(`Component ${component.name} matched multiple groups: [${matchingGroups.map(g => g.name).join(', ')}], selected: ${bestGroup.name}`);
      }
      
      groupedComponents[bestGroup.id].push(component);
      assignedComponents.add(component.id);
      console.log(`Assigned ${component.name} to group ${bestGroup.name}`);
    }
  });

  return groupedComponents;
};

/**
 * Calculates bounding box for a group of components
 */
export const calculateGroupBounds = (components: VectorComponent[]): {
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
    height: maxY - minY
  };
};