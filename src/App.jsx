import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { categories, inventory, matchOptions } from './data'

const STORAGE_KEY = 'supplies-costco-sheet-v2'
const COSTCO_SEARCH_BASE = 'https://www.costcobusinessdelivery.com/CatalogSearch?keyword='

function buildCostcoUrl(item) {
  if (item.customUrl?.trim()) {
    return item.customUrl.trim()
  }

  return `${COSTCO_SEARCH_BASE}${encodeURIComponent(item.searchTerm || item.name)}`
}

function formatMatchLabel(matchType) {
  if (matchType === 'exact') return 'Exact'
  if (matchType === 'alternate') return 'Closest match'
  return 'Needs review'
}

function App() {
  const [items, setItems] = useState(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY)

    if (!saved) {
      return inventory
    }

    try {
      const parsed = JSON.parse(saved)
      return inventory.map((item) => ({ ...item, ...parsed[item.id] }))
    } catch {
      return inventory
    }
  })
  const [selectedId, setSelectedId] = useState(inventory[0].id)
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchValue, setSearchValue] = useState('')

  useEffect(() => {
    const payload = Object.fromEntries(items.map((item) => [item.id, item]))
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  }, [items])

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCategory =
        categoryFilter === 'All' || item.category === categoryFilter
      const matchesSearch =
        item.name.toLowerCase().includes(searchValue.toLowerCase()) ||
        item.note.toLowerCase().includes(searchValue.toLowerCase())

      const status =
        item.inCart && item.quantity > 0
          ? 'cart'
          : item.matchType === 'pick'
            ? 'unmatched'
            : 'saved'

      const matchesStatus = statusFilter === 'all' || status === statusFilter

      return matchesCategory && matchesSearch && matchesStatus
    })
  }, [categoryFilter, items, searchValue, statusFilter])

  const selectedItem =
    items.find((item) => item.id === selectedId) ?? filteredItems[0] ?? items[0]

  const cartItems = items.filter((item) => item.inCart && item.quantity > 0)
  const savedItems = items.filter((item) => !item.inCart || item.quantity === 0)
  const reviewItems = items.filter((item) => item.matchType === 'pick')

  function updateItem(id, patch) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  function openItem(item) {
    window.open(buildCostcoUrl(item), '_blank', 'noopener,noreferrer')
  }

  function openCart() {
    cartItems.forEach((item) => openItem(item))
  }

  function resetList() {
    setItems(inventory)
    setSelectedId(inventory[0].id)
  }

  return (
    <div className="app-shell">
      <header className="hero-panel">
        <div>
          <p className="eyebrow">Costco Business Ordering Workspace</p>
          <h1>Office restock sheet with direct Costco launch links</h1>
          <p className="hero-copy">
            Your master list is preloaded, highlighted items are already in the
            cart, and every item can remember its preferred Costco match for the
            next order cycle.
          </p>
        </div>

        <div className="hero-actions">
          <button className="primary-button" onClick={openCart}>
            Open cart items in Costco
          </button>
          <button className="secondary-button" onClick={resetList}>
            Reset to original sheet
          </button>
        </div>
      </header>

      <section className="stats-grid">
        <article className="stat-card">
          <span className="stat-label">Cart items</span>
          <strong>{cartItems.length}</strong>
          <span className="stat-subtext">
            {cartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}{' '}
            total units ready to order
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Saved list</span>
          <strong>{savedItems.length}</strong>
          <span className="stat-subtext">Kept for later ordering cycles</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Needs review</span>
          <strong>{reviewItems.length}</strong>
          <span className="stat-subtext">Items without a locked-in preferred match</span>
        </article>
      </section>

      <main className="workspace-grid">
        <section className="sheet-panel">
          <div className="toolbar">
            <input
              aria-label="Search supplies"
              className="search-input"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search items, notes, or mismatches"
            />

            <select
              className="toolbar-select"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              className="toolbar-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="cart">Cart</option>
              <option value="saved">Saved</option>
              <option value="unmatched">Needs review</option>
            </select>
          </div>

          <div className="sheet-table">
            <div className="sheet-head">
              <span>Cart</span>
              <span>Item</span>
              <span>Qty</span>
              <span>Item #</span>
              <span>Match</span>
              <span>Action</span>
            </div>

            {filteredItems.map((item) => {
              const isActive = selectedItem?.id === item.id
              const statusClass = item.inCart && item.quantity > 0 ? 'cart' : item.matchType

              return (
                <button
                  key={item.id}
                  className={`sheet-row ${isActive ? 'active' : ''}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <span className="cell-checkbox" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={item.inCart}
                      onChange={(event) =>
                        updateItem(item.id, {
                          inCart: event.target.checked,
                          quantity:
                            event.target.checked && item.quantity < 1 ? 1 : item.quantity,
                        })
                      }
                    />
                  </span>

                  <span className="cell-item">
                    <strong>{item.name}</strong>
                    <small>{item.category}</small>
                  </span>

                  <span className="cell-qty" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="number"
                      min="0"
                      value={item.quantity}
                      onChange={(event) =>
                        updateItem(item.id, {
                          quantity: Number(event.target.value),
                          inCart: Number(event.target.value) > 0 ? item.inCart : false,
                        })
                      }
                    />
                  </span>

                  <span className="cell-item-number">
                    {item.itemNumber || 'Pending'}
                  </span>

                  <span className={`match-pill ${statusClass}`}>
                    {formatMatchLabel(item.matchType)}
                  </span>

                  <span className="cell-action" onClick={(event) => event.stopPropagation()}>
                    <button
                      className="link-button"
                      onClick={() => openItem(item)}
                    >
                      Open
                    </button>
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <aside className="detail-panel">
          <div className="detail-card">
            <p className="detail-label">Selected item</p>
            <h2>{selectedItem.name}</h2>
            <p className="detail-note">{selectedItem.note}</p>

            <div className="detail-meta">
              <span>{selectedItem.category}</span>
              <span>Item # {selectedItem.itemNumber || 'Pending'}</span>
              {selectedItem.price && <span>{selectedItem.price}</span>}
              <span>{selectedItem.inCart ? 'Cart' : 'Saved list'}</span>
            </div>
          </div>

          <div className="detail-card form-card">
            <label>
              Preferred Costco match
              <input
                type="text"
                value={selectedItem.preferredMatch}
                onChange={(event) =>
                  updateItem(selectedItem.id, { preferredMatch: event.target.value })
                }
                placeholder="Lock in the exact product name you prefer"
              />
            </label>

            <label>
              Costco search term
              <input
                type="text"
                value={selectedItem.searchTerm}
                onChange={(event) =>
                  updateItem(selectedItem.id, { searchTerm: event.target.value })
                }
                placeholder="How this item should search on Costco"
              />
            </label>

            <label>
              Direct product URL
              <input
                type="url"
                value={selectedItem.customUrl || ''}
                onChange={(event) =>
                  updateItem(selectedItem.id, { customUrl: event.target.value })
                }
                placeholder="Optional exact Costco product page"
              />
            </label>

            <label>
              Match confidence
              <select
                value={selectedItem.matchType}
                onChange={(event) =>
                  updateItem(selectedItem.id, { matchType: event.target.value })
                }
              >
                {matchOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="detail-actions">
              <button className="primary-button" onClick={() => openItem(selectedItem)}>
                Open selected in Costco
              </button>
              <button
                className="secondary-button"
                onClick={() =>
                  updateItem(selectedItem.id, {
                    inCart: !selectedItem.inCart,
                    quantity:
                      !selectedItem.inCart && selectedItem.quantity < 1
                        ? 1
                        : selectedItem.quantity,
                  })
                }
              >
                {selectedItem.inCart ? 'Move to saved list' : 'Add to cart'}
              </button>
            </div>
          </div>

          <div className="detail-card">
            <p className="detail-label">Current cart</p>
            <ul className="cart-list">
              {cartItems.map((item) => (
                <li key={item.id}>
                  <span>{item.name}</span>
                  <strong>Qty {item.quantity}</strong>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </main>
    </div>
  )
}

export default App
