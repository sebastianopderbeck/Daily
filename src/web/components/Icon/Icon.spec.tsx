import { render } from '@testing-library/react'
import Icon from './Icon'
import styles from './Icon.module.css'

const svgOf = (container: HTMLElement): SVGSVGElement | null => container.querySelector('svg')

describe('Icon', () => {
  it('bounces when asked to pop', () => {
    const { container } = render(<Icon name="check" pop />)
    expect(svgOf(container)).toHaveClass(styles.icon, styles.pop)
  })

  it('stays still by default', () => {
    const { container } = render(<Icon name="content_copy" />)
    expect(svgOf(container)).not.toHaveClass(styles.pop)
  })
})
