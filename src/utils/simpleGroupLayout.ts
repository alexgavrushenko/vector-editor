import type { VectorComponent, VectorConnection, VectorGroup } from '../types/vector';
import { arrangeComponentsDepthBased } from './depthBasedLayout';
import { arrangeComponents } from './layoutUtils';

/**
 * Simple external algorithm fallback - grid layout
 */
const simpleGridLayout = (components: VectorComponent[]): VectorComponent[] => {
  const GRID_SIZE = 250;
  const cols = Math.ceil(Math.sqrt(components.length));
  
  return components.map((component, index) => ({
    ...component,
    position: {
      x: (index % cols) * GRID_SIZE,
      y: Math.floor(index / cols) * GRID_SIZE
    }
  }));
};

/**
 * Group layout using depth-based algorithm with ELK and grid fallbacks
 */
export const arrangeComponentsSimpleGroups = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[]
): Promise<{ components: VectorComponent[], groups: VectorGroup[] }> => {
  
  console.log('=== GROUP LAYOUT WITH DEPTH ALGORITHM ===');
  console.log('Total components:', components.length);
  console.log('Groups:', groups.length);

  try {
    // Try depth-based layout first
    console.log('Attempting depth-based layout...');
    const result = await arrangeComponentsDepthBased(components, connections, groups);
    console.log('Depth-based layout successful');
    return result;
  } catch (error) {
    console.log('Depth-based layout failed, trying ELK:', error);
    
    try {
      // Try ELK layout as fallback
      console.log('Attempting ELK layout...');
      const layoutedComponents = await arrangeComponents(components, connections);
      console.log('ELK layout successful');
      
      // Calculate group bounds for ELK result
      const { groupComponents, calculateGroupBounds } = await import('./groupUtils');
      const groupedComponents = groupComponents(layoutedComponents, groups);
      const layoutedGroups: VectorGroup[] = [];

      for (const group of groups) {
        const groupComponentList = groupedComponents[group.id];
        if (groupComponentList.length === 0) continue;

        const bounds = calculateGroupBounds(groupComponentList);
        layoutedGroups.push({
          ...group,
          position: { x: bounds.x, y: bounds.y },
          size: { width: bounds.width, height: bounds.height }
        });
      }

      return {
        components: layoutedComponents,
        groups: layoutedGroups
      };
    } catch (elkError) {
      console.log('ELK layout failed, using simple grid fallback:', elkError);
      
      // Final fallback to grid layout
      const layoutedComponents = simpleGridLayout(components);
      
      const { groupComponents, calculateGroupBounds } = await import('./groupUtils');
      const groupedComponents = groupComponents(layoutedComponents, groups);
      const layoutedGroups: VectorGroup[] = [];

      for (const group of groups) {
        const groupComponentList = groupedComponents[group.id];
        if (groupComponentList.length === 0) continue;

        const bounds = calculateGroupBounds(groupComponentList);
        layoutedGroups.push({
          ...group,
          position: { x: bounds.x, y: bounds.y },
          size: { width: bounds.width, height: bounds.height }
        });
      }

      return {
        components: layoutedComponents,
        groups: layoutedGroups
      };
    }
  }
};