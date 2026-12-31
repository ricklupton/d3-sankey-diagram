import sankey from '../src/sankey.js'
import sankeyLink from '../src/linkPath.js'
import tape from 'tape'
import compareSVGPath from './compareSVGPath.js'

// Minimal example from https://github.com/ricklupton/d3-sankey-diagram/issues/25
function circularGraph (direction, nodeWidth) {
  const graph = {
    nodes: ['a', 'b', 'c'].map(id => ({ id, title: id, direction })),
    links: [
      { source: 'a', target: 'b', value: 1 },
      { source: 'b', target: 'c', value: 1.2 },
      { source: 'c', target: 'a', value: 0.2 }
    ]
  }
  sankey()
    .nodeWidth(nodeWidth)
    .extent([[50, 10], [550, 390]])(graph)
  return graph
}

function linkBetween (graph, source, target) {
  return graph.links.find(link => link.source.id === source && link.target.id === target)
}

function turnPoints (points) {
  const turns = []
  for (let i = 1; i < points.length; ++i) {
    if (points[i].d !== points[i - 1].d) turns.push(i)
  }
  return turns
}

tape('sankey() records circular link turns at node ports', test => {
  for (const nodeWidth of [1, 30]) {
    const graph = circularGraph('r', nodeWidth)
    const nodes = new Map(graph.nodes.map(node => [node.id, node]))
    const link = linkBetween(graph, 'c', 'a')
    const turns = turnPoints(link.points)

    test.deepEqual(turns, [1, link.points.length - 1], `nodeWidth ${nodeWidth}: two turns`)
    test.equal(link.points[0].x, nodes.get('c').x1, `nodeWidth ${nodeWidth}: leaves c at its right port`)
    test.equal(link.points[turns[0]].x, nodes.get('c').x1, `nodeWidth ${nodeWidth}: first turn at c's right port`)
    test.equal(link.points[turns[1] - 1].x, nodes.get('a').x0, `nodeWidth ${nodeWidth}: last turn at a's left port`)
    test.equal(link.points[turns[1]].x, nodes.get('a').x0, `nodeWidth ${nodeWidth}: enters a at its left port`)

    // With backwards nodes the circular link is a->b and turns around at
    // both ends. The two points at each turn must share an x coordinate so
    // that the U-turn is not slanted by the node width.
    const backwardsGraph = circularGraph('l', nodeWidth)
    const backwardsLink = linkBetween(backwardsGraph, 'a', 'b')
    const backwardsTurns = turnPoints(backwardsLink.points)
    test.ok(backwardsTurns.length > 0, `nodeWidth ${nodeWidth}: backwards link has turns`)
    backwardsTurns.forEach(turn => {
      test.equal(backwardsLink.points[turn].x, backwardsLink.points[turn - 1].x,
        `nodeWidth ${nodeWidth}: backwards turn at point ${turn} is not slanted`)
    })
  }
  test.end()
})

tape('sankeyLink() draws circular links without angled turns for nodeWidth > 1', test => {
  const narrow = linkBetween(circularGraph('r', 1), 'c', 'a')
  const wide = linkBetween(circularGraph('r', 30), 'c', 'a')
  const narrowPath = sankeyLink()(narrow)
  const widePath = sankeyLink()(wide)

  compareSVGPath(test, widePath, narrowPath)

  const arcs = widePath.match(/A[^A-Za-z]+/g) || []
  const arcAngles = arcs.map(arc => Number(arc.trim().split(/\s+/)[2]))
  test.ok(arcAngles.length > 0, 'path contains arcs')
  test.ok(
    arcAngles.every(angle => angle === 0 || Math.abs(angle - Math.PI / 2) < 1e-6),
    'arcs are straight or quarter turns'
  )
  test.end()
})
