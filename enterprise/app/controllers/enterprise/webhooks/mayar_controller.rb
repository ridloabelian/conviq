class Enterprise::Webhooks::MayarController < ActionController::API
  ALLOWED_PLANS = %w[growth business premium enterprise].freeze
  SELF_HOSTED_PLANS = %w[premium enterprise].freeze

  before_action :verify_token

  def process_payload
    account_id = params[:accountId]
    plan = params[:plan]
    clean_plan = plan.to_s.downcase
    is_self_hosted = ActiveModel::Type::Boolean.new.cast(params[:isSelfHosted])

    return render json: { error: 'Missing accountId or plan' }, status: :unprocessable_entity if account_id.blank? || plan.blank?
    return render json: { error: "Invalid plan: #{plan}" }, status: :unprocessable_entity unless ALLOWED_PLANS.include?(clean_plan)

    account = Account.find_by(id: account_id)
    return render json: { error: "Account not found with ID: #{account_id}" }, status: :not_found unless account

    db_plan_name = provision_account!(account, clean_plan, is_self_hosted)
    render json: { success: true, plan: db_plan_name }, status: :ok
  end

  private

  def provision_account!(account, clean_plan, is_self_hosted)
    valid_self_hosted = is_self_hosted && SELF_HOSTED_PLANS.include?(clean_plan)
    update_self_hosted_configs!(clean_plan) if valid_self_hosted

    db_plan_name = valid_self_hosted ? 'Enterprise' : normalized_plan_name(clean_plan)
    update_account_billing!(account, db_plan_name)
    Enterprise::Billing::ReconcilePlanFeaturesService.new(account: account).perform

    current_limits = account.limits || {}
    account.update!(limits: current_limits.merge('captain_responses' => captain_responses_limit(db_plan_name, clean_plan)))
    db_plan_name
  end

  def normalized_plan_name(clean_plan)
    case clean_plan
    when 'growth' then 'Startups'
    when 'business' then 'Business'
    when 'premium' then 'Premium'
    when 'enterprise' then 'Enterprise'
    else clean_plan.titleize
    end
  end

  def update_self_hosted_configs!(clean_plan)
    plan_config = InstallationConfig.find_by(name: 'INSTALLATION_PRICING_PLAN')
    plan_config&.update!(value: clean_plan)

    quantity_config = InstallationConfig.find_by(name: 'INSTALLATION_PRICING_PLAN_QUANTITY')
    quantity_config&.update!(value: 10)
  end

  def update_account_billing!(account, db_plan_name)
    account.update!(
      custom_attributes: (account.custom_attributes || {}).merge(
        'plan_name' => db_plan_name,
        'subscription_status' => 'active',
        'subscription_ends_on' => 1.month.from_now.iso8601,
        'mayar_invoice_id' => params[:invoiceId],
        'mayar_customer_email' => params[:email]
      )
    )
  end

  def captain_responses_limit(db_plan_name, clean_plan)
    responses_limit = default_captain_limit(db_plan_name)
    limits_config = InstallationConfig.find_by(name: 'CAPTAIN_CLOUD_PLAN_LIMITS')&.value
    return responses_limit if limits_config.blank?

    parsed_config = limits_config.is_a?(String) ? JSON.parse(limits_config) : limits_config
    plan_config = parsed_config[db_plan_name.downcase] || parsed_config[clean_plan]
    plan_config && plan_config['responses'] ? plan_config['responses'].to_i : responses_limit
  rescue StandardError => e
    Rails.logger.error "Failed to parse CAPTAIN_CLOUD_PLAN_LIMITS in Mayar webhook: #{e.message}"
    responses_limit
  end

  def default_captain_limit(db_plan_name)
    case db_plan_name.downcase
    when 'startups' then 300
    when 'business' then 500
    when 'enterprise' then 800
    else 0
    end
  end

  def verify_token
    token = request.headers['X-Conviq-Webhook-Token']
    expected_token = ENV.fetch('MAYAR_WEBHOOK_TOKEN', nil)

    authorized = expected_token.present? && token.present? && ActiveSupport::SecurityUtils.secure_compare(token, expected_token)
    return if authorized

    render json: { error: 'Unauthorized' }, status: :unauthorized
  end
end
