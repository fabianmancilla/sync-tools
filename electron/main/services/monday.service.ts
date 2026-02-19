import { SettingsService } from './settings.service'

export interface MondayBoard {
  id: string
  name: string
  description?: string
  state: string
  workspace?: {
    id: string
    name: string
  }
}

export interface MondayItem {
  id: string
  name: string
  state: string
  column_values: Array<{
    id: string
    title: string
    value: string | null
    text: string | null
  }>
  group?: {
    id: string
    title: string
  }
}

export interface MondayColumn {
  id: string
  title: string
  type: string
  settings_str?: string
}

export interface MondayTestResult {
  success: boolean
  user?: {
    id: string
    name: string
    email: string
  }
  error?: string
}

export class MondayService {
  private apiToken: string
  private apiUrl = 'https://api.monday.com/v2'

  constructor(apiToken?: string) {
    // Usar token proporcionado o fallback a token global
    this.apiToken = apiToken || SettingsService.getIntegrations().mondayToken || ''
  }

  /**
   * Check if the service has a valid token
   */
  hasToken(): boolean {
    return !!this.apiToken && this.apiToken !== 'your_monday_api_token_here'
  }

  /**
   * Execute a GraphQL query against Monday API
   */
  private async query<T = unknown>(query: string, variables?: Record<string, unknown>): Promise<T> {
    if (!this.apiToken) {
      throw new Error('Monday API token not configured')
    }

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: this.apiToken,
        'API-Version': '2024-01',
      },
      body: JSON.stringify({ query, variables }),
    })

    if (!response.ok) {
      throw new Error(`Monday API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()

    if (data.errors) {
      throw new Error(`Monday GraphQL error: ${JSON.stringify(data.errors)}`)
    }

    return data.data as T
  }

  /**
   * Test the API connection
   */
  async testConnection(): Promise<MondayTestResult> {
    try {
      const result = await this.query<{ me: { id: string; name: string; email: string } }>(`
        query {
          me {
            id
            name
            email
          }
        }
      `)

      return {
        success: true,
        user: result.me,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Get all boards accessible to the user
   */
  async getBoards(limit = 50): Promise<MondayBoard[]> {
    const result = await this.query<{ boards: MondayBoard[] }>(
      `
      query ($limit: Int!) {
        boards(limit: $limit) {
          id
          name
          description
          state
          workspace {
            id
            name
          }
        }
      }
    `,
      { limit }
    )

    return result.boards
  }

  /**
   * Get a specific board by ID
   */
  async getBoard(boardId: string): Promise<MondayBoard | null> {
    const result = await this.query<{ boards: MondayBoard[] }>(
      `
      query ($ids: [ID!]) {
        boards(ids: $ids) {
          id
          name
          description
          state
          workspace {
            id
            name
          }
        }
      }
    `,
      { ids: [boardId] }
    )

    return result.boards[0] || null
  }

  /**
   * Get columns for a board
   */
  async getBoardColumns(boardId: string): Promise<MondayColumn[]> {
    const result = await this.query<{ boards: Array<{ columns: MondayColumn[] }> }>(
      `
      query ($ids: [ID!]) {
        boards(ids: $ids) {
          columns {
            id
            title
            type
            settings_str
          }
        }
      }
    `,
      { ids: [boardId] }
    )

    return result.boards[0]?.columns || []
  }

  /**
   * Get items from a board
   */
  async getBoardItems(boardId: string, limit = 100): Promise<MondayItem[]> {
    const result = await this.query<{ boards: Array<{ items_page: { items: MondayItem[] } }> }>(
      `
      query ($ids: [ID!], $limit: Int!) {
        boards(ids: $ids) {
          items_page(limit: $limit) {
            items {
              id
              name
              state
              column_values {
                id
                title: column {
                  title
                }
                value
                text
              }
              group {
                id
                title
              }
            }
          }
        }
      }
    `,
      { ids: [boardId], limit }
    )

    return result.boards[0]?.items_page?.items || []
  }

  /**
   * Get a specific item by ID
   */
  async getItem(itemId: string): Promise<MondayItem | null> {
    const result = await this.query<{ items: MondayItem[] }>(
      `
      query ($ids: [ID!]) {
        items(ids: $ids) {
          id
          name
          state
          column_values {
            id
            title: column {
              title
            }
            value
            text
          }
          group {
            id
            title
          }
        }
      }
    `,
      { ids: [itemId] }
    )

    return result.items[0] || null
  }

  /**
   * Update an item's column value
   */
  async updateItem(itemId: string, columnId: string, value: string): Promise<{ id: string }> {
    const result = await this.query<{ change_column_value: { id: string } }>(
      `
      mutation ($itemId: ID!, $columnId: String!, $value: JSON!) {
        change_column_value(item_id: $itemId, column_id: $columnId, value: $value) {
          id
        }
      }
    `,
      {
        itemId,
        columnId,
        value: JSON.stringify(value),
      }
    )

    return result.change_column_value
  }

  /**
   * Create an update (comment) on an item
   */
  async createUpdate(itemId: string, body: string): Promise<{ id: string }> {
    const result = await this.query<{ create_update: { id: string } }>(
      `
      mutation ($itemId: ID!, $body: String!) {
        create_update(item_id: $itemId, body: $body) {
          id
        }
      }
    `,
      { itemId, body }
    )

    return result.create_update
  }

  /**
   * Change an item's status
   */
  async changeStatus(itemId: string, statusLabel: string): Promise<{ id: string }> {
    const result = await this.query<{ change_column_value: { id: string } }>(
      `
      mutation ($itemId: ID!, $value: JSON!) {
        change_column_value(item_id: $itemId, column_id: "status", value: $value) {
          id
        }
      }
    `,
      {
        itemId,
        value: JSON.stringify({ label: statusLabel }),
      }
    )

    return result.change_column_value
  }

  /**
   * Create a new item in a board
   */
  async createItem(
    boardId: string,
    itemName: string,
    columnValues?: Record<string, unknown>,
    groupId?: string
  ): Promise<{ id: string }> {
    const result = await this.query<{ create_item: { id: string } }>(
      `
      mutation ($boardId: ID!, $itemName: String!, $columnValues: JSON, $groupId: String) {
        create_item(board_id: $boardId, item_name: $itemName, column_values: $columnValues, group_id: $groupId) {
          id
        }
      }
    `,
      {
        boardId,
        itemName,
        columnValues: columnValues ? JSON.stringify(columnValues) : null,
        groupId,
      }
    )

    return result.create_item
  }

  /**
   * Search for items by name in a board
   */
  async searchItems(boardId: string, searchTerm: string): Promise<MondayItem[]> {
    // Monday doesn't have a direct search API, so we get all items and filter
    const items = await this.getBoardItems(boardId, 500)
    const lowerTerm = searchTerm.toLowerCase()

    return items.filter((item) => item.name.toLowerCase().includes(lowerTerm))
  }
}
