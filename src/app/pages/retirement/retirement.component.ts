import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import * as d3 from 'd3';

@Component({
  selector: 'app-retirement',
  templateUrl: './retirement.component.html',
  styleUrls: ['./retirement.component.css']
})
export class RetirementComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('d3Chart', { static: false }) d3ChartRef!: ElementRef<HTMLDivElement>;
  private svg: any = null;
  currentBalance: number = 127420;
  annualGrowth: number = 7.2;
  yearsToRetirement: number = 32;
  annualWithdrawal: number = 50000;
  yearsUntil80: number = 15;
  annualContribution: number = 7000;
  isEditingBalance: boolean = false;
  isEditingContribution: boolean = false;
  tempBalance: string = '';
  tempContribution: string = '';
  
  // Scenario management
  showSaveModal: boolean = false;
  newScenarioName: string = '';
  savedScenarios: Array<{name: string, data: any}> = [];
  selectedScenario: string = '';
  currentYear: number = new Date().getFullYear();
  

  // Local storage keys
  private readonly STORAGE_KEYS = {
    CURRENT_BALANCE: 'retirement_current_balance',
    ANNUAL_GROWTH: 'retirement_annual_growth',
    YEARS_TO_RETIREMENT: 'retirement_years_to_retirement',
    ANNUAL_WITHDRAWAL: 'retirement_annual_withdrawal',
    YEARS_UNTIL_80: 'retirement_years_until_80',
    ANNUAL_CONTRIBUTION: 'retirement_annual_contribution',
    SCENARIOS: 'retirement_scenarios'
  };

  ngOnInit(): void {
    this.loadSettings();
    this.loadScenarios();
  }

  ngAfterViewInit(): void {
    this.createD3Chart();
  }

  ngOnDestroy(): void {
    this.saveSettings();
    if (this.svg) {
      this.svg.remove();
    }
  }

  private loadSettings(): void {
    try {
      const savedBalance = localStorage.getItem(this.STORAGE_KEYS.CURRENT_BALANCE);
      const savedGrowth = localStorage.getItem(this.STORAGE_KEYS.ANNUAL_GROWTH);
      const savedYears = localStorage.getItem(this.STORAGE_KEYS.YEARS_TO_RETIREMENT);
      const savedWithdrawal = localStorage.getItem(this.STORAGE_KEYS.ANNUAL_WITHDRAWAL);
      const savedYearsUntil80 = localStorage.getItem(this.STORAGE_KEYS.YEARS_UNTIL_80);
      const savedContribution = localStorage.getItem(this.STORAGE_KEYS.ANNUAL_CONTRIBUTION);

      if (savedBalance) {
        this.currentBalance = parseFloat(savedBalance);
      }
      if (savedGrowth) {
        this.annualGrowth = parseFloat(savedGrowth);
      }
      if (savedYears) {
        this.yearsToRetirement = parseInt(savedYears);
      }
      if (savedWithdrawal) {
        this.annualWithdrawal = parseFloat(savedWithdrawal);
      }
      if (savedYearsUntil80) {
        this.yearsUntil80 = parseInt(savedYearsUntil80);
      }
      if (savedContribution) {
        this.annualContribution = parseFloat(savedContribution);
      }
    } catch (error) {
      console.warn('Failed to load retirement settings from localStorage:', error);
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(this.STORAGE_KEYS.CURRENT_BALANCE, this.currentBalance.toString());
      localStorage.setItem(this.STORAGE_KEYS.ANNUAL_GROWTH, this.annualGrowth.toString());
      localStorage.setItem(this.STORAGE_KEYS.YEARS_TO_RETIREMENT, this.yearsToRetirement.toString());
      localStorage.setItem(this.STORAGE_KEYS.ANNUAL_WITHDRAWAL, this.annualWithdrawal.toString());
      localStorage.setItem(this.STORAGE_KEYS.YEARS_UNTIL_80, this.yearsUntil80.toString());
      localStorage.setItem(this.STORAGE_KEYS.ANNUAL_CONTRIBUTION, this.annualContribution.toString());
    } catch (error) {
      console.warn('Failed to save retirement settings to localStorage:', error);
    }
  }

  startEditingBalance(): void {
    this.isEditingBalance = true;
    this.tempBalance = this.currentBalance.toString();
  }

  saveBalance(): void {
    const newBalance = parseFloat(this.tempBalance.replace(/[$,]/g, ''));
    if (!isNaN(newBalance) && newBalance >= 0) {
      this.currentBalance = newBalance;
      this.saveSettings();
      this.updateD3Chart();
    }
    this.isEditingBalance = false;
  }

  cancelEditing(): void {
    this.isEditingBalance = false;
  }


  startEditingContribution(): void {
    this.isEditingContribution = true;
    this.tempContribution = this.annualContribution.toString();
  }

  saveContribution(): void {
    const newContribution = parseFloat(this.tempContribution.replace(/[$,]/g, ''));
    if (!isNaN(newContribution) && newContribution >= 0) {
      this.annualContribution = newContribution;
      this.saveSettings();
      this.updateD3Chart();
    }
    this.isEditingContribution = false;
  }

  cancelContributionEditing(): void {
    this.isEditingContribution = false;
  }

  onGrowthChange(event: any): void {
    this.annualGrowth = parseFloat(event.target.value);
    this.saveSettings();
    this.updateD3Chart();
  }

  onYearsChange(event: any): void {
    this.yearsToRetirement = parseFloat(event.target.value);
    this.saveSettings();
    this.updateD3Chart();
  }

  onYearsUntil80Change(event: any): void {
    this.yearsUntil80 = parseFloat(event.target.value);
    this.saveSettings();
    this.updateD3Chart();
  }

  onWithdrawalChange(event: any): void {
    this.annualWithdrawal = parseFloat(event.target.value);
    this.saveSettings();
    this.updateD3Chart();
  }

  formatCurrency(value: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  }

  getProjectedBalances(): Array<{year: number, balance: number, growth: number, withdrawal: number, contribution: number, netChange: number}> {
    const projections = [];
    let currentBalance = this.currentBalance;
    const retirementYear = this.currentYear + this.yearsToRetirement;
    const totalYears = this.yearsToRetirement + this.yearsUntil80; // Total projection timeframe
    const startingBalance = this.currentBalance;
    let cumulativeWithdrawals = 0;
    let cumulativeContributions = 0;
    
    for (let i = 0; i <= totalYears; i++) {
      const year = this.currentYear + i;
      const isWithdrawalYear = year >= retirementYear;
      const contribution = i === 0 ? 0 : (isWithdrawalYear ? 0 : this.annualContribution);
      const balanceAfterContribution = i === 0 ? currentBalance : currentBalance + contribution;
      const growth = i === 0 ? 0 : (balanceAfterContribution * this.annualGrowth / 100);
      const withdrawal = isWithdrawalYear ? this.annualWithdrawal : 0;
      const balance = i === 0 ? currentBalance : balanceAfterContribution + growth - withdrawal;
      
      // Ensure balance doesn't become invalid
      const safeBalance = Math.max(0, balance);
      
      if (isWithdrawalYear) {
        cumulativeWithdrawals += withdrawal;
      }
      if (contribution > 0) {
        cumulativeContributions += contribution;
      }
      
      const cumulativeNetChange = safeBalance - startingBalance - cumulativeContributions - cumulativeWithdrawals;
      
      projections.push({
        year: year,
        balance: safeBalance,
        growth: growth,
        withdrawal: withdrawal,
        contribution: contribution,
        netChange: cumulativeNetChange
      });
      
      currentBalance = safeBalance;
    }
    
    return projections;
  }

  resetToDefaults(): void {
    this.currentBalance = 127420;
    this.annualGrowth = 7.2;
    this.yearsToRetirement = 32;
    this.annualWithdrawal = 50000;
    this.yearsUntil80 = 15;
    this.annualContribution = 7000;
    this.saveSettings();
    this.updateD3Chart();
  }

  get retirementYear(): number {
    return this.currentYear + this.yearsToRetirement;
  }

  createD3Chart(): void {
    if (!this.d3ChartRef) return;

    const element = this.d3ChartRef.nativeElement;
    const data = this.getProjectedBalances();
    
    // Clear any existing chart
    d3.select(element).selectAll('*').remove();
    
    // Set dimensions and margins
    const margin = { top: 20, right: 60, bottom: 50, left: 80 };
    const width = element.clientWidth - margin.left - margin.right;
    const height = 400 - margin.top - margin.bottom;
    
    // Create SVG
    this.svg = d3.select(element)
      .append('svg')
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom);
    
    const g = this.svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);
    
    // Scales
    const xScale = d3.scaleBand()
      .domain(data.map(d => d.year.toString()))
      .range([0, width])
      .padding(0.1);
    
    const maxBalance = d3.max(data, d => d.balance) || 0;
    const minBalance = d3.min(data, d => d.balance) || 0;
    const yScale = d3.scaleLinear()
      .domain([Math.min(0, minBalance), maxBalance])
      .range([height, 0]);
    
    // Add grid lines
    g.selectAll('.grid-line')
      .data(yScale.ticks(5))
      .enter()
      .append('line')
      .attr('class', 'grid-line')
      .attr('x1', 0)
      .attr('x2', width)
      .attr('y1', (d: number) => yScale(d))
      .attr('y2', (d: number) => yScale(d))
      .attr('stroke', '#e5e7eb')
      .attr('stroke-width', 1);
    
    // Create stacked data for waterfall
    const stackedData = data.map(d => ({
      ...d,
      contributionStart: 0,
      contributionEnd: d.contribution,
      growthStart: d.contribution,
      growthEnd: d.contribution + d.growth,
      withdrawalStart: d.contribution + d.growth,
      withdrawalEnd: d.contribution + d.growth - d.withdrawal
    }));
    
    // Add bars for contributions
    g.selectAll('.contribution-bar')
      .data(stackedData.filter(d => d.contribution > 0))
      .enter()
      .append('rect')
      .attr('class', 'contribution-bar')
      .attr('x', (d: any) => xScale(d.year.toString()) || 0)
      .attr('y', (d: any) => yScale(d.contributionEnd))
      .attr('width', xScale.bandwidth())
      .attr('height', (d: any) => yScale(d.contributionStart) - yScale(d.contributionEnd))
      .attr('fill', '#6366f1')
      .attr('stroke', '#4f46e5')
      .attr('stroke-width', 1);
    
    // Add bars for growth
    g.selectAll('.growth-bar')
      .data(stackedData.filter(d => d.growth > 0))
      .enter()
      .append('rect')
      .attr('class', 'growth-bar')
      .attr('x', (d: any) => xScale(d.year.toString()) || 0)
      .attr('y', (d: any) => yScale(d.growthEnd))
      .attr('width', xScale.bandwidth())
      .attr('height', (d: any) => yScale(d.growthStart) - yScale(d.growthEnd))
      .attr('fill', '#10b981')
      .attr('stroke', '#059669')
      .attr('stroke-width', 1);
    
    // Add bars for withdrawals (negative)
    g.selectAll('.withdrawal-bar')
      .data(stackedData.filter(d => d.withdrawal > 0))
      .enter()
      .append('rect')
      .attr('class', 'withdrawal-bar')
      .attr('x', (d: any) => xScale(d.year.toString()) || 0)
      .attr('y', (d: any) => yScale(d.withdrawalStart))
      .attr('width', xScale.bandwidth())
      .attr('height', (d: any) => yScale(d.withdrawalEnd) - yScale(d.withdrawalStart))
      .attr('fill', '#ef4444')
      .attr('stroke', '#dc2626')
      .attr('stroke-width', 1);
    
    // Add balance trend line
    const line = d3.line<any>()
      .x(d => (xScale(d.year.toString()) || 0) + xScale.bandwidth() / 2)
      .y(d => yScale(d.balance))
      .curve(d3.curveMonotoneX);
    
    g.append('path')
      .datum(data)
      .attr('class', 'balance-line')
      .attr('fill', 'none')
      .attr('stroke', '#3b82f6')
      .attr('stroke-width', 3)
      .attr('d', line);
    
    // Add axes
    g.append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale)
        .tickValues(xScale.domain().filter((d, i) => i % 5 === 0)));
    
    g.append('g')
      .call(d3.axisLeft(yScale)
        .tickFormat(d => d3.format('$,.0s')(d)));
    
    // Add retirement marker
    const retirementYear = this.currentYear + this.yearsToRetirement;
    if (xScale(retirementYear.toString())) {
      g.append('line')
        .attr('x1', (xScale(retirementYear.toString()) || 0) + xScale.bandwidth() / 2)
        .attr('x2', (xScale(retirementYear.toString()) || 0) + xScale.bandwidth() / 2)
        .attr('y1', 0)
        .attr('y2', height)
        .attr('stroke', '#dc2626')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '5,5');
      
      g.append('text')
        .attr('x', (xScale(retirementYear.toString()) || 0) + xScale.bandwidth() / 2)
        .attr('y', -5)
        .attr('text-anchor', 'middle')
        .attr('fill', '#dc2626')
        .attr('font-size', '12px')
        .attr('font-weight', 'bold')
        .text('Retirement');
    }
    
    // Add tooltips
    const tooltip = d3.select('body').append('div')
      .attr('class', 'tooltip')
      .style('opacity', 0)
      .style('position', 'absolute')
      .style('background', '#1f2937')
      .style('color', 'white')
      .style('padding', '8px')
      .style('border-radius', '4px')
      .style('font-size', '12px')
      .style('pointer-events', 'none');
    
    // Add invisible rectangles for hover
    g.selectAll('.hover-rect')
      .data(data)
      .enter()
      .append('rect')
      .attr('class', 'hover-rect')
      .attr('x', (d: any) => xScale(d.year.toString()) || 0)
      .attr('y', 0)
      .attr('width', xScale.bandwidth())
      .attr('height', height)
      .attr('fill', 'transparent')
      .on('mouseover', (event: any, d: any) => {
        tooltip.transition().duration(200).style('opacity', .9);
        tooltip.html(`
          <div><strong>${d.year}</strong></div>
          <div>Balance: ${this.formatCurrency(d.balance)}</div>
          ${d.contribution > 0 ? `<div>Contribution: +${this.formatCurrency(d.contribution)}</div>` : ''}
          ${d.growth > 0 ? `<div>Growth: +${this.formatCurrency(d.growth)}</div>` : ''}
          ${d.withdrawal > 0 ? `<div>Withdrawal: -${this.formatCurrency(d.withdrawal)}</div>` : ''}
        `)
        .style('left', (event.pageX + 10) + 'px')
        .style('top', (event.pageY - 28) + 'px');
      })
      .on('mouseout', () => {
        tooltip.transition().duration(500).style('opacity', 0);
      });
  }

  updateD3Chart(): void {
    if (this.svg) {
      this.createD3Chart();
    }
  }

  // Scenario Management Methods
  openSaveModal(): void {
    this.showSaveModal = true;
    this.newScenarioName = '';
  }

  closeSaveModal(): void {
    this.showSaveModal = false;
    this.newScenarioName = '';
  }

  saveScenario(): void {
    if (!this.newScenarioName.trim()) {
      return;
    }

    const scenarioData = {
      currentBalance: this.currentBalance,
      annualGrowth: this.annualGrowth,
      yearsToRetirement: this.yearsToRetirement,
      annualWithdrawal: this.annualWithdrawal,
      yearsUntil80: this.yearsUntil80,
      annualContribution: this.annualContribution
    };

    // Check if scenario with this name already exists
    const existingIndex = this.savedScenarios.findIndex(s => s.name === this.newScenarioName.trim());
    if (existingIndex >= 0) {
      // Update existing scenario
      this.savedScenarios[existingIndex].data = scenarioData;
    } else {
      // Add new scenario
      this.savedScenarios.push({
        name: this.newScenarioName.trim(),
        data: scenarioData
      });
    }

    this.saveScenarios();
    this.closeSaveModal();
  }

  loadScenario(): void {
    if (!this.selectedScenario) {
      return;
    }

    const scenario = this.savedScenarios.find(s => s.name === this.selectedScenario);
    if (scenario) {
      this.currentBalance = scenario.data.currentBalance;
      this.annualGrowth = scenario.data.annualGrowth;
      this.yearsToRetirement = scenario.data.yearsToRetirement;
      this.annualWithdrawal = scenario.data.annualWithdrawal;
      this.yearsUntil80 = scenario.data.yearsUntil80;
      this.annualContribution = scenario.data.annualContribution;
      this.saveSettings();
      this.updateD3Chart();
    }
  }

  deleteScenario(): void {
    if (!this.selectedScenario) {
      return;
    }

    this.savedScenarios = this.savedScenarios.filter(s => s.name !== this.selectedScenario);
    this.selectedScenario = '';
    this.saveScenarios();
  }

  private loadScenarios(): void {
    try {
      const savedScenarios = localStorage.getItem(this.STORAGE_KEYS.SCENARIOS);
      if (savedScenarios) {
        this.savedScenarios = JSON.parse(savedScenarios);
      }
    } catch (error) {
      console.warn('Failed to load scenarios from localStorage:', error);
      this.savedScenarios = [];
    }
  }

  private saveScenarios(): void {
    try {
      localStorage.setItem(this.STORAGE_KEYS.SCENARIOS, JSON.stringify(this.savedScenarios));
    } catch (error) {
      console.warn('Failed to save scenarios to localStorage:', error);
    }
  }

}
